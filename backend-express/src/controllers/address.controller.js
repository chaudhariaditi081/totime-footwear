const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId } = require('../utils/values');

const FIELDS = new Set([
  'addressLabel', 'recipientName', 'phone', 'addressLine1', 'addressLine2', 'locality',
  'city', 'state', 'postalCode', 'countryCode', 'isDefault',
]);

function userId(request) {
  return String(request.authenticatedUser.id);
}

function addressFromRow(row) {
  return {
    id: String(row.id),
    addressLabel: row.addressLabel,
    recipientName: row.recipientName,
    phone: row.phone,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    locality: row.locality,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    countryCode: row.countryCode,
    isDefault: Boolean(row.isDefault),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function validateAddress(body, isCreate) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Request body must be a JSON object.');
  const unknown = Object.keys(body).find((key) => !FIELDS.has(key));
  if (unknown) throw new HttpError(400, `Unsupported address field: ${unknown}.`);
  if (!isCreate && Object.keys(body).length === 0) throw new HttpError(400, 'Provide at least one address field to update.');

  const result = {};
  const required = [
    ['recipientName', 160], ['phone', 32], ['addressLine1', 255], ['city', 120], ['state', 120], ['postalCode', 20],
  ];
  for (const [field, max] of required) {
    const value = body[field];
    if (value === undefined) {
      if (isCreate) throw new HttpError(400, `${field} is required.`);
      continue;
    }
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
      throw new HttpError(400, `${field} must be 1 to ${max} characters.`);
    }
    result[field] = value.trim();
  }

  const optionalText = [
    ['addressLabel', 40], ['addressLine2', 255], ['locality', 120],
  ];
  for (const [field, max] of optionalText) {
    if (body[field] === undefined) continue;
    if (body[field] !== null && (typeof body[field] !== 'string' || body[field].trim().length > max)) {
      throw new HttpError(400, `${field} must be at most ${max} characters or null.`);
    }
    result[field] = body[field] === null || !body[field].trim() ? null : body[field].trim();
  }

  if (body.countryCode !== undefined) {
    if (typeof body.countryCode !== 'string' || !/^[A-Za-z]{2}$/.test(body.countryCode.trim())) {
      throw new HttpError(400, 'countryCode must be a two-letter country code.');
    }
    result.countryCode = body.countryCode.trim().toUpperCase();
  }
  if (body.isDefault !== undefined) {
    if (typeof body.isDefault !== 'boolean') throw new HttpError(400, 'isDefault must be true or false.');
    result.isDefault = body.isDefault;
  }
  return result;
}

async function lockCustomer(connection, id) {
  const [rows] = await connection.execute("SELECT id FROM users WHERE id = ? AND account_status = 'ACTIVE' FOR UPDATE", [id]);
  if (rows.length === 0) throw new HttpError(401, 'The customer account is unavailable.');
}

async function listAddresses(request, response, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT id, address_label AS addressLabel, recipient_name AS recipientName, phone,
              address_line1 AS addressLine1, address_line2 AS addressLine2, locality, city, state,
              postal_code AS postalCode, country_code AS countryCode, is_default AS isDefault,
              created_at AS createdAt, updated_at AS updatedAt
       FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC, id DESC`,
      [userId(request)],
    );
    return response.status(200).json({ status: 'success', addresses: rows.map(addressFromRow) });
  } catch (error) {
    return next(error);
  }
}

async function createAddress(request, response, next) {
  try {
    const values = validateAddress(request.body, true);
    const ownerId = userId(request);
    const address = await withTransaction(async (connection) => {
      await lockCustomer(connection, ownerId);
      const [defaults] = await connection.execute('SELECT id FROM addresses WHERE user_id = ? AND is_default = 1 LIMIT 1', [ownerId]);
      const isDefault = values.isDefault === undefined ? defaults.length === 0 : values.isDefault;
      if (isDefault) await connection.execute('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [ownerId]);

      const [result] = await connection.execute(
        `INSERT INTO addresses
           (user_id, address_label, recipient_name, phone, address_line1, address_line2, locality,
            city, state, postal_code, country_code, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [ownerId, values.addressLabel ?? null, values.recipientName, values.phone, values.addressLine1,
          values.addressLine2 ?? null, values.locality ?? null, values.city, values.state, values.postalCode,
          values.countryCode || 'IN', isDefault ? 1 : 0],
      );
      const [rows] = await connection.execute(
        `SELECT id, address_label AS addressLabel, recipient_name AS recipientName, phone,
                address_line1 AS addressLine1, address_line2 AS addressLine2, locality, city, state,
                postal_code AS postalCode, country_code AS countryCode, is_default AS isDefault,
                created_at AS createdAt, updated_at AS updatedAt
         FROM addresses WHERE id = ? AND user_id = ?`,
        [String(result.insertId), ownerId],
      );
      return addressFromRow(rows[0]);
    });
    return response.status(201).json({ status: 'success', address });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return response.status(409).json({ status: 'error', message: 'An address with this label already exists.' });
    return next(error);
  }
}

async function updateAddress(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Address id must be a positive integer.');
    const values = validateAddress(request.body, false);
    const ownerId = userId(request);
    const address = await withTransaction(async (connection) => {
      await lockCustomer(connection, ownerId);
      const [existingRows] = await connection.execute(
        `SELECT id, address_label AS addressLabel, recipient_name AS recipientName, phone,
                address_line1 AS addressLine1, address_line2 AS addressLine2, locality, city, state,
                postal_code AS postalCode, country_code AS countryCode, is_default AS isDefault
         FROM addresses WHERE id = ? AND user_id = ? FOR UPDATE`,
        [id, ownerId],
      );
      if (existingRows.length === 0) throw new HttpError(404, 'Address not found.');
      const existing = addressFromRow(existingRows[0]);
      const next = { ...existing, ...values };
      if (values.isDefault === true) await connection.execute('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [ownerId]);

      await connection.execute(
        `UPDATE addresses SET address_label = ?, recipient_name = ?, phone = ?, address_line1 = ?,
           address_line2 = ?, locality = ?, city = ?, state = ?, postal_code = ?, country_code = ?, is_default = ?
         WHERE id = ? AND user_id = ?`,
        [next.addressLabel, next.recipientName, next.phone, next.addressLine1, next.addressLine2,
          next.locality, next.city, next.state, next.postalCode, next.countryCode,
          next.isDefault ? 1 : 0, id, ownerId],
      );
      const [rows] = await connection.execute(
        `SELECT id, address_label AS addressLabel, recipient_name AS recipientName, phone,
                address_line1 AS addressLine1, address_line2 AS addressLine2, locality, city, state,
                postal_code AS postalCode, country_code AS countryCode, is_default AS isDefault,
                created_at AS createdAt, updated_at AS updatedAt
         FROM addresses WHERE id = ? AND user_id = ?`,
        [id, ownerId],
      );
      return addressFromRow(rows[0]);
    });
    return response.status(200).json({ status: 'success', address });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return response.status(409).json({ status: 'error', message: 'An address with this label already exists.' });
    return next(error);
  }
}

async function deleteAddress(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Address id must be a positive integer.');
    const ownerId = userId(request);
    await withTransaction(async (connection) => {
      await lockCustomer(connection, ownerId);
      const [addresses] = await connection.execute(
        'SELECT id, is_default AS isDefault FROM addresses WHERE id = ? AND user_id = ? FOR UPDATE', [id, ownerId],
      );
      if (addresses.length === 0) throw new HttpError(404, 'Address not found.');
      await connection.execute('DELETE FROM addresses WHERE id = ? AND user_id = ?', [id, ownerId]);
      if (addresses[0].isDefault) {
        const [remaining] = await connection.execute(
          'SELECT id FROM addresses WHERE user_id = ? ORDER BY created_at ASC, id ASC LIMIT 1', [ownerId],
        );
        if (remaining.length) await connection.execute('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?', [remaining[0].id, ownerId]);
      }
    });
    return response.status(200).json({ status: 'success', message: 'Address removed.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listAddresses, createAddress, updateAddress, deleteAddress };
