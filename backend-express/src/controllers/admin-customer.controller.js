const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId } = require('../utils/values');
const { orderSummarySelect, getOrderDetails } = require('../services/order.service');

const CUSTOMER_SUMMARY = `
  SELECT u.id, u.full_name AS fullName, u.email, u.phone,
         u.created_at AS registeredAt, u.account_status AS accountStatus,
         (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS totalOrders,
         (SELECT COALESCE(SUM(o.total_amount), 0)
          FROM orders o
          WHERE o.user_id = u.id AND o.order_status <> 'CANCELLED'
            AND o.payment_status <> 'REFUNDED') AS totalPurchaseAmount
  FROM users u`;

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function shapeCustomer(row) {
  return {
    id: String(row.id),
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    registeredAt: row.registeredAt,
    totalOrders: Number(row.totalOrders || 0),
    totalPurchaseAmount: row.totalPurchaseAmount,
    accountStatus: row.accountStatus,
  };
}

function validateListQuery(query) {
  const allowed = new Set(['search', 'dateFrom', 'dateTo', 'status', 'page', 'limit']);
  const unknown = Object.keys(query).find((key) => !allowed.has(key));
  if (unknown) throw new HttpError(400, `Unsupported customer filter: ${unknown}.`);

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search.length > 120) throw new HttpError(400, 'Search must be 120 characters or fewer.');
  for (const field of ['dateFrom', 'dateTo']) {
    if (query[field] !== undefined && !validDate(query[field])) {
      throw new HttpError(400, `${field} must be a valid date in YYYY-MM-DD format.`);
    }
  }
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) {
    throw new HttpError(400, 'dateFrom cannot be after dateTo.');
  }
  const status = query.status || '';
  if (status && !['ACTIVE', 'DISABLED', 'DELETED'].includes(status)) {
    throw new HttpError(400, 'status must be ACTIVE, DISABLED, or DELETED.');
  }

  const integer = (value, fallback, maximum, name) => {
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > maximum) {
      throw new HttpError(400, `${name} must be between 1 and ${maximum}.`);
    }
    return Number(value);
  };
  return {
    search,
    dateFrom: query.dateFrom,
    dateTo: query.dateTo,
    status,
    page: integer(query.page, 1, 1000000, 'page'),
    limit: integer(query.limit, 25, 100, 'limit'),
  };
}

async function listCustomers(request, response, next) {
  try {
    const filters = validateListQuery(request.query);
    const where = ['u.role = \'CUSTOMER\''];
    const parameters = [];
    if (filters.search) {
      where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
      const term = `%${filters.search}%`;
      parameters.push(term, term, term);
    }
    if (filters.dateFrom) {
      where.push('u.created_at >= ?');
      parameters.push(`${filters.dateFrom} 00:00:00`);
    }
    if (filters.dateTo) {
      where.push('u.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      parameters.push(`${filters.dateTo} 00:00:00`);
    }
    if (filters.status) {
      where.push('u.account_status = ?');
      parameters.push(filters.status);
    }
    const whereSql = where.join(' AND ');
    const [[countRows], [rows]] = await Promise.all([
      pool.execute(`SELECT COUNT(*) AS total FROM users u WHERE ${whereSql}`, parameters),
      pool.execute(
        `${CUSTOMER_SUMMARY}
         WHERE ${whereSql}
         ORDER BY u.created_at DESC, u.id DESC
         LIMIT ? OFFSET ?`,
        [...parameters, filters.limit, (filters.page - 1) * filters.limit],
      ),
    ]);
    const total = Number(countRows[0]?.total || 0);
    return response.status(200).json({
      status: 'success',
      customers: rows.map(shapeCustomer),
      pagination: { page: filters.page, limit: filters.limit, total, pages: Math.ceil(total / filters.limit) },
    });
  } catch (error) {
    return next(error);
  }
}

async function getCustomer(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Customer id must be a positive integer.');
    const [rows] = await pool.execute(
      `${CUSTOMER_SUMMARY} WHERE u.id = ? AND u.role = 'CUSTOMER' LIMIT 1`,
      [id],
    );
    if (!rows[0]) throw new HttpError(404, 'Customer not found.');

    const [addressRows] = await pool.execute(
      `SELECT id, address_label AS addressLabel, recipient_name AS recipientName, phone,
              address_line1 AS addressLine1, address_line2 AS addressLine2, locality,
              city, state, postal_code AS postalCode, country_code AS countryCode,
              is_default AS isDefault, created_at AS createdAt
       FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC, id DESC`,
      [id],
    );
    const [orderRows] = await pool.execute(
      `${orderSummarySelect} WHERE o.user_id = ? ORDER BY o.created_at DESC, o.id DESC`,
      [id],
    );
    const orders = await Promise.all(orderRows.map((order) => getOrderDetails(pool, String(order.id), id)));

    return response.status(200).json({
      status: 'success',
      customer: {
        ...shapeCustomer(rows[0]),
        addresses: addressRows.map((address) => ({
          ...address,
          id: String(address.id),
          isDefault: Boolean(address.isDefault),
        })),
        orders,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function setCustomerStatus(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Customer id must be a positive integer.');
    if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)
        || Object.keys(request.body).length !== 1 || typeof request.body.isActive !== 'boolean') {
      throw new HttpError(400, 'Provide isActive as true or false.');
    }

    const customer = await withTransaction(async (connection) => {
      const [rows] = await connection.execute(
        'SELECT id, full_name AS fullName, email, phone, role, account_status AS accountStatus FROM users WHERE id = ? FOR UPDATE',
        [id],
      );
      if (!rows[0] || rows[0].role !== 'CUSTOMER') throw new HttpError(404, 'Customer not found.');
      if (rows[0].accountStatus === 'DELETED') throw new HttpError(409, 'Deleted customer accounts cannot be reactivated or changed.');
      const accountStatus = request.body.isActive ? 'ACTIVE' : 'DISABLED';
      await connection.execute('UPDATE users SET account_status = ? WHERE id = ?', [accountStatus, id]);
      return { ...rows[0], accountStatus };
    });

    return response.status(200).json({
      status: 'success',
      customer: {
        id: String(customer.id),
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
        accountStatus: customer.accountStatus,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listCustomers, getCustomer, setCustomerStatus };
