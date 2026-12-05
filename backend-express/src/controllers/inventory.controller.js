const crypto = require('node:crypto');
const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId } = require('../utils/values');
const { insertInventoryMovement } = require('../services/inventory-movement.service');

const STOCK_TYPES = new Set(['OPENING', 'STOCK_ADDED', 'STOCK_REMOVED', 'STOCK_SET', 'MARK_UNAVAILABLE', 'ORDER_PLACED', 'CANCEL_RESTOCK', 'THRESHOLD_UPDATED']);
const SYSTEMS = new Set(['UK', 'US', 'EU']);

function safeInteger(value, name, { signed = false, max = 1000000 } = {}) {
  if (!(typeof value === 'number' || typeof value === 'string')) throw new HttpError(400, `${name} must be a whole number.`);
  const text = String(value).trim();
  if (!(signed ? /^-?\d+$/.test(text) : /^\d+$/.test(text))) throw new HttpError(400, `${name} must be a whole number.`);
  const number = Number(text);
  if (!Number.isSafeInteger(number) || Math.abs(number) > max) throw new HttpError(400, `${name} must be between ${signed ? '-' : ''}0 and ${max}.`);
  return number;
}

function positiveId(value, name) {
  const id = parseId(value);
  if (!id) throw new HttpError(400, `${name} must be a positive integer.`);
  return id;
}

function makeSku(productId, sizeSystem, sizeValue, colorName) {
  const colorSlug = colorName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
  return `P${productId}-${sizeSystem}-${String(sizeValue).replace('.', '-')}-${colorSlug || 'COLOR'}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`.slice(0, 80);
}

const VARIANT_SELECT = `SELECT i.id, i.product_id AS productId, p.name AS productName, p.base_price AS price,
                               i.product_size_id AS sizeId, ps.size_system AS sizeSystem, ps.size_value AS sizeValue,
                               i.product_color_id AS colorId, pc.color_name AS colorName, pc.color_hex AS colorHex,
                               i.sku, i.stock_quantity AS stockQuantity, i.reserved_quantity AS reservedQuantity,
                               (i.stock_quantity - i.reserved_quantity) AS availableStock, i.reorder_level AS reorderLevel,
                               i.updated_at AS updatedAt
                        FROM inventory i JOIN products p ON p.id = i.product_id
                        JOIN product_sizes ps ON ps.id = i.product_size_id AND ps.product_id = i.product_id
                        JOIN product_colors pc ON pc.id = i.product_color_id AND pc.product_id = i.product_id`;

async function getInventoryStats(_request, response, next) {
  try {
    const [[row]] = await pool.query(`
      SELECT (SELECT COUNT(*) FROM products) AS totalProducts,
             COALESCE((SELECT SUM(i.stock_quantity - i.reserved_quantity) FROM inventory i), 0) AS totalAvailableStock,
             (SELECT COUNT(*) FROM products p WHERE p.is_active = 1 AND EXISTS (
                SELECT 1 FROM inventory i WHERE i.product_id = p.id
                  AND i.stock_quantity > i.reserved_quantity
                  AND i.stock_quantity - i.reserved_quantity <= i.reorder_level AND i.reorder_level > 0
             )) AS lowStockProducts,
             (SELECT COUNT(*) FROM products p WHERE p.is_active = 1 AND NOT EXISTS (
                SELECT 1 FROM inventory i WHERE i.product_id = p.id AND i.stock_quantity > i.reserved_quantity
             )) AS outOfStockProducts,
             COALESCE((SELECT SUM((i.stock_quantity - i.reserved_quantity) * p.base_price)
                       FROM inventory i JOIN products p ON p.id = i.product_id), 0) AS totalStockValue`);
    return response.status(200).json({ status: 'success', stats: {
      totalProducts: Number(row.totalProducts), totalAvailableStock: row.totalAvailableStock,
      lowStockProducts: Number(row.lowStockProducts), outOfStockProducts: Number(row.outOfStockProducts),
      totalStockValue: row.totalStockValue,
    } });
  } catch (error) { return next(error); }
}

function inventoryFilters(query) {
  const allowed = new Set(['search', 'status', 'page', 'limit']);
  const unknown = Object.keys(query).find((key) => !allowed.has(key));
  if (unknown) throw new HttpError(400, `Unsupported inventory filter: ${unknown}.`);
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search.length > 120) throw new HttpError(400, 'Search must be at most 120 characters.');
  const status = query.status || '';
  if (status && !['LOW', 'OUT', 'IN_STOCK'].includes(status)) throw new HttpError(400, 'status must be LOW, OUT, or IN_STOCK.');
  const int = (value, fallback, max, key) => {
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > max) throw new HttpError(400, `${key} must be between 1 and ${max}.`);
    return Number(value);
  };
  return { search, status, page: int(query.page, 1, 1000000, 'page'), limit: int(query.limit, 100, 100, 'limit') };
}

async function listInventory(request, response, next) {
  try {
    const filters = inventoryFilters(request.query);
    const conditions = ['1 = 1']; const params = [];
    if (filters.search) {
      conditions.push('(p.name LIKE ? OR p.slug LIKE ? OR EXISTS (SELECT 1 FROM inventory si WHERE si.product_id = p.id AND si.sku LIKE ?))');
      const term = `%${filters.search}%`; params.push(term, term, term);
    }
    if (filters.status === 'LOW') conditions.push(`EXISTS (SELECT 1 FROM inventory li WHERE li.product_id = p.id AND li.stock_quantity > li.reserved_quantity AND li.reorder_level > 0 AND li.stock_quantity - li.reserved_quantity <= li.reorder_level)`);
    if (filters.status === 'OUT') conditions.push(`NOT EXISTS (SELECT 1 FROM inventory oi WHERE oi.product_id = p.id AND oi.stock_quantity > oi.reserved_quantity)`);
    if (filters.status === 'IN_STOCK') conditions.push(`EXISTS (SELECT 1 FROM inventory si WHERE si.product_id = p.id AND si.stock_quantity > si.reserved_quantity)`);
    const where = conditions.join(' AND ');
    const [[countRows], [rows]] = await Promise.all([
      pool.execute(`SELECT COUNT(*) AS total FROM products p WHERE ${where}`, params),
      pool.execute(`
        SELECT p.id, p.name, p.slug, p.base_price AS price, p.compare_at_price AS compareAtPrice,
               p.is_active AS isActive, COALESCE(SUM(i.stock_quantity - i.reserved_quantity), 0) AS availableStock,
               COALESCE(SUM((i.stock_quantity - i.reserved_quantity) * p.base_price), 0) AS stockValue,
               COUNT(i.id) AS variantCount,
               SUM(CASE WHEN i.id IS NOT NULL AND i.stock_quantity > i.reserved_quantity
                          AND i.reorder_level > 0 AND i.stock_quantity - i.reserved_quantity <= i.reorder_level THEN 1 ELSE 0 END) AS lowVariantCount,
               SUM(CASE WHEN i.id IS NOT NULL AND i.stock_quantity <= i.reserved_quantity THEN 1 ELSE 0 END) AS outVariantCount
        FROM products p LEFT JOIN inventory i ON i.product_id = p.id
        WHERE ${where}
        GROUP BY p.id ORDER BY p.is_active DESC, p.name, p.id
        LIMIT ? OFFSET ?`, [...params, filters.limit, (filters.page - 1) * filters.limit]),
    ]);
    const products = rows.map((row) => ({
      ...row, id: String(row.id), isActive: Boolean(row.isActive),
      availableStock: String(row.availableStock), stockValue: String(row.stockValue),
      variantCount: Number(row.variantCount), lowVariantCount: Number(row.lowVariantCount || 0),
      outVariantCount: Number(row.outVariantCount || 0), variants: [],
    }));
    if (products.length) {
      const ids = products.map((product) => product.id); const placeholders = ids.map(() => '?').join(',');
      const [variants] = await pool.execute(`${VARIANT_SELECT} WHERE i.product_id IN (${placeholders}) ORDER BY ps.size_system, ps.size_value, pc.color_name`, ids);
      const byProduct = new Map(products.map((product) => [product.id, product]));
      for (const variant of variants) byProduct.get(String(variant.productId))?.variants.push({
        id: String(variant.id), productId: String(variant.productId), sizeId: String(variant.sizeId),
        sizeSystem: variant.sizeSystem, sizeValue: variant.sizeValue, colorId: String(variant.colorId),
        colorName: variant.colorName, colorHex: variant.colorHex, sku: variant.sku,
        stockQuantity: String(variant.stockQuantity), reservedQuantity: String(variant.reservedQuantity),
        availableStock: String(variant.availableStock), reorderLevel: String(variant.reorderLevel), updatedAt: variant.updatedAt,
      });
    }
    const total = Number(countRows[0]?.total || 0);
    return response.status(200).json({ status: 'success', products, pagination: { page: filters.page, limit: filters.limit, total, pages: Math.ceil(total / filters.limit) } });
  } catch (error) { return next(error); }
}

async function updateInventory(request, response, next) {
  try {
    const inventoryId = positiveId(request.params.inventoryId, 'inventoryId');
    const body = request.body;
    const allowed = new Set(['adjustment', 'stockQuantity', 'reorderLevel', 'action', 'note']);
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !allowed.has(key)) || !Object.keys(body).length) {
      throw new HttpError(400, 'Provide stockQuantity, adjustment, reorderLevel, or MARK_UNAVAILABLE action.');
    }
    if (body.adjustment !== undefined && body.stockQuantity !== undefined) throw new HttpError(400, 'Use adjustment or stockQuantity, not both.');
    if (body.action !== undefined && body.action !== 'MARK_UNAVAILABLE') throw new HttpError(400, 'action must be MARK_UNAVAILABLE.');
    if (body.action && (body.adjustment !== undefined || body.stockQuantity !== undefined)) throw new HttpError(400, 'Do not combine MARK_UNAVAILABLE with another stock change.');
    const adjustment = body.adjustment === undefined ? null : safeInteger(body.adjustment, 'adjustment', { signed: true });
    const stockQuantity = body.stockQuantity === undefined ? null : safeInteger(body.stockQuantity, 'stockQuantity');
    const reorderLevel = body.reorderLevel === undefined ? null : safeInteger(body.reorderLevel, 'reorderLevel');
    if (body.note !== undefined && (typeof body.note !== 'string' || body.note.trim().length > 500)) throw new HttpError(400, 'note must be text up to 500 characters.');
    const note = body.note?.trim() || null;
    if (adjustment === 0) throw new HttpError(400, 'adjustment must not be zero.');

    const result = await withTransaction(async (connection) => {
      const [rows] = await connection.execute(`${VARIANT_SELECT} WHERE i.id = ? FOR UPDATE`, [inventoryId]);
      const inventory = rows[0];
      if (!inventory) throw new HttpError(404, 'Inventory variant not found.');
      const before = Number(inventory.stockQuantity); const reserved = Number(inventory.reservedQuantity);
      let after = before;
      if (body.action === 'MARK_UNAVAILABLE') after = reserved;
      else if (adjustment !== null) after = before + adjustment;
      else if (stockQuantity !== null) after = stockQuantity;
      if (after < reserved) throw new HttpError(409, `Stock cannot be reduced below ${reserved} reserved units.`);
      if (after > 1000000) throw new HttpError(400, 'Stock quantity exceeds the supported limit.');
      if (stockQuantity !== null || adjustment !== null || body.action) {
        await connection.execute('UPDATE inventory SET stock_quantity = ? WHERE id = ?', [after, inventoryId]);
      }
      if (reorderLevel !== null) await connection.execute('UPDATE inventory SET reorder_level = ? WHERE id = ?', [reorderLevel, inventoryId]);

      if (after !== before) {
        const movementType = body.action ? 'MARK_UNAVAILABLE' : adjustment !== null ? (adjustment > 0 ? 'STOCK_ADDED' : 'STOCK_REMOVED') : 'STOCK_SET';
        await insertInventoryMovement(connection, { inventory, movementType, before, after, quantityChange: after - before, adminId: request.authenticatedUser.id, note });
      }
      if (reorderLevel !== null && Number(reorderLevel) !== Number(inventory.reorderLevel)) {
        await insertInventoryMovement(connection, { inventory, movementType: 'THRESHOLD_UPDATED', before, after: before, quantityChange: 0, adminId: request.authenticatedUser.id, note: note || `Minimum stock threshold set to ${reorderLevel}.` });
      }
      const [updated] = await connection.execute(`${VARIANT_SELECT} WHERE i.id = ?`, [inventoryId]);
      return updated[0];
    });
    return response.status(200).json({ status: 'success', inventory: result });
  } catch (error) { return next(error); }
}

async function createInventoryVariant(request, response, next) {
  try {
    const body = request.body;
    const allowed = new Set(['productId', 'sizeSystem', 'sizeValue', 'colorName', 'colorHex', 'sku', 'stockQuantity', 'reorderLevel']);
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !allowed.has(key))) throw new HttpError(400, 'Unsupported variant field.');
    const productId = positiveId(body.productId, 'productId');
    const sizeSystem = String(body.sizeSystem || 'UK').toUpperCase();
    if (!SYSTEMS.has(sizeSystem)) throw new HttpError(400, 'sizeSystem must be UK, US, or EU.');
    const sizeValue = typeof body.sizeValue === 'number' || typeof body.sizeValue === 'string' ? String(body.sizeValue).trim() : '';
    if (!/^\d{1,2}(?:\.\d)?$/.test(sizeValue) || Number(sizeValue) <= 0 || Number(sizeValue) > 99.9) throw new HttpError(400, 'sizeValue must be a positive number with at most one decimal place.');
    const colorName = typeof body.colorName === 'string' ? body.colorName.trim() : '';
    if (!colorName || colorName.length > 60) throw new HttpError(400, 'colorName must be 1 to 60 characters.');
    const colorHex = body.colorHex === undefined || body.colorHex === null || body.colorHex === '' ? null : body.colorHex;
    if (colorHex !== null && (typeof colorHex !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(colorHex))) throw new HttpError(400, 'colorHex must be a hex colour such as #222222.');
    const stockQuantity = body.stockQuantity === undefined ? 0 : safeInteger(body.stockQuantity, 'stockQuantity');
    const reorderLevel = body.reorderLevel === undefined ? 0 : safeInteger(body.reorderLevel, 'reorderLevel');
    let sku = body.sku === undefined || body.sku === '' ? null : body.sku;
    if (sku !== null && (typeof sku !== 'string' || !/^[A-Za-z0-9._-]{1,80}$/.test(sku.trim()))) throw new HttpError(400, 'sku must be 1 to 80 letters, numbers, dots, underscores, or hyphens.');

    const inventory = await withTransaction(async (connection) => {
      const [products] = await connection.execute('SELECT id, name FROM products WHERE id = ? FOR UPDATE', [productId]);
      if (!products[0]) throw new HttpError(404, 'Product not found.');
      const [sizes] = await connection.execute(
        `INSERT INTO product_sizes (product_id, size_system, size_value) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`, [productId, sizeSystem, Number(sizeValue).toFixed(1)],
      );
      const sizeId = String(sizes.insertId);
      const [colors] = await connection.execute(
        `INSERT INTO product_colors (product_id, color_name, color_hex) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), color_hex = COALESCE(VALUES(color_hex), color_hex)`,
        [productId, colorName, colorHex],
      );
      const colorId = String(colors.insertId);
      const finalSku = sku?.trim() || makeSku(productId, sizeSystem, Number(sizeValue).toFixed(1), colorName);
      const [insert] = await connection.execute(
        `INSERT INTO inventory (product_id, product_size_id, product_color_id, sku, stock_quantity, reorder_level)
         VALUES (?, ?, ?, ?, ?, ?)`, [productId, sizeId, colorId, finalSku, stockQuantity, reorderLevel],
      );
      const [rows] = await connection.execute(`${VARIANT_SELECT} WHERE i.id = ?`, [String(insert.insertId)]);
      const saved = rows[0];
      await insertInventoryMovement(connection, {
        inventory: saved, movementType: stockQuantity ? 'STOCK_ADDED' : 'OPENING', before: 0,
        after: stockQuantity, quantityChange: stockQuantity, adminId: request.authenticatedUser.id,
        note: 'Inventory variant created.',
      });
      return saved;
    });
    return response.status(201).json({ status: 'success', inventory });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return response.status(409).json({ status: 'error', message: 'This size and colour combination already has inventory, or the SKU is already in use.' });
    return next(error);
  }
}

async function listInventoryMovements(request, response, next) {
  try {
    const allowed = new Set(['productId', 'inventoryId', 'movementType', 'page', 'limit']);
    const unknown = Object.keys(request.query).find((key) => !allowed.has(key));
    if (unknown) throw new HttpError(400, `Unsupported movement filter: ${unknown}.`);
    const conditions = []; const params = [];
    if (request.query.productId) { conditions.push('m.product_id = ?'); params.push(positiveId(request.query.productId, 'productId')); }
    if (request.query.inventoryId) { conditions.push('m.inventory_id = ?'); params.push(positiveId(request.query.inventoryId, 'inventoryId')); }
    if (request.query.movementType) {
      if (!STOCK_TYPES.has(request.query.movementType)) throw new HttpError(400, 'movementType is invalid.');
      conditions.push('m.movement_type = ?'); params.push(request.query.movementType);
    }
    const page = request.query.page === undefined ? 1 : safeInteger(request.query.page, 'page', { max: 1000000 });
    const limit = request.query.limit === undefined ? 100 : safeInteger(request.query.limit, 'limit', { max: 100 });
    if (page < 1 || limit < 1) throw new HttpError(400, 'page and limit must be positive integers.');
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[countRows], [rows]] = await Promise.all([
      pool.execute(`SELECT COUNT(*) AS total FROM inventory_movements m ${where}`, params),
      pool.execute(
        `SELECT m.id, m.inventory_id AS inventoryId, m.product_id AS productId,
                m.product_name_snapshot AS productName, m.sku_snapshot AS sku,
                m.size_system_snapshot AS sizeSystem, m.size_value_snapshot AS sizeValue,
                m.color_name_snapshot AS colorName, m.movement_type AS movementType,
                m.quantity_change AS quantityChange, m.quantity_before AS quantityBefore,
                m.quantity_after AS quantityAfter, m.reference_type AS referenceType,
                m.reference_id AS referenceId, m.note, m.created_at AS createdAt,
                u.full_name AS changedBy
         FROM inventory_movements m LEFT JOIN users u ON u.id = m.changed_by
         ${where} ORDER BY m.created_at DESC, m.id DESC LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit],
      ),
    ]);
    const total = Number(countRows[0]?.total || 0);
    return response.status(200).json({ status: 'success', movements: rows.map((row) => ({
      ...row, id: String(row.id), inventoryId: row.inventoryId === null ? null : String(row.inventoryId),
      productId: String(row.productId), referenceId: row.referenceId === null ? null : String(row.referenceId),
    })), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { return next(error); }
}

module.exports = { getInventoryStats, listInventory, updateInventory, createInventoryVariant, listInventoryMovements };
