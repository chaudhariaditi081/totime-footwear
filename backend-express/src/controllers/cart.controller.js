const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId, parseQuantity, decimalToCents, centsToDecimal, quantityToDecimal } = require('../utils/values');

const cartSelect = `SELECT ci.id, ci.inventory_id AS inventoryId, ci.quantity,
                           p.id AS productId, p.name AS productName, p.slug AS productSlug,
                           p.is_active AS isActive, p.base_price AS unitPrice,
                           ps.id AS sizeId, ps.size_system AS sizeSystem, ps.size_value AS sizeValue,
                           pc.id AS colorId, pc.color_name AS colorName, pc.color_hex AS colorHex,
                           CAST(i.stock_quantity - i.reserved_quantity AS DECIMAL(10,2)) AS availableStock,
                           CAST(ci.quantity * p.base_price AS DECIMAL(12,2)) AS lineSubtotal,
                           (SELECT pi.image_url
                            FROM product_images pi
                            WHERE pi.product_id = p.id
                              AND (pi.product_color_id = pc.id OR pi.product_color_id IS NULL)
                            ORDER BY (pi.product_color_id = pc.id) DESC, pi.is_primary DESC, pi.sort_order ASC, pi.id ASC
                            LIMIT 1) AS imageUrl
                    FROM cart_items ci
                    JOIN inventory i ON i.id = ci.inventory_id
                    JOIN products p ON p.id = i.product_id
                    JOIN product_sizes ps ON ps.id = i.product_size_id AND ps.product_id = i.product_id
                    JOIN product_colors pc ON pc.id = i.product_color_id AND pc.product_id = i.product_id`;

function customerId(request) {
  return String(request.authenticatedUser.id);
}

function validateItemBody(body, allowVariant) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }
  const allowed = allowVariant ? ['productId', 'sizeId', 'colorId', 'quantity'] : ['quantity'];
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new HttpError(400, `Unsupported cart field: ${unknown[0]}.`);

  const quantity = parseQuantity(body.quantity);
  if (quantity === null) throw new HttpError(400, 'quantity must be a whole number from 1 to 1000000.');
  if (!allowVariant) return { quantity };

  const productId = parseId(body.productId);
  const sizeId = parseId(body.sizeId);
  const colorId = parseId(body.colorId);
  if (!productId || !sizeId || !colorId) {
    throw new HttpError(400, 'productId, sizeId, and colorId must be positive integer ids.');
  }
  return { productId, sizeId, colorId, quantity };
}

async function lockCustomer(connection, userId) {
  const [rows] = await connection.execute(
    "SELECT id FROM users WHERE id = ? AND account_status = 'ACTIVE' FOR UPDATE",
    [userId],
  );
  if (rows.length === 0) throw new HttpError(401, 'The customer account is unavailable.');
}

async function getCartData(userId) {
  const [rows] = await pool.execute(`${cartSelect} WHERE ci.user_id = ? ORDER BY ci.added_at ASC, ci.id ASC`, [userId]);
  let subtotalCents = 0n;
  const items = rows.map((row) => {
    subtotalCents += decimalToCents(row.lineSubtotal);
    return {
      id: String(row.id),
      inventoryId: String(row.inventoryId),
      productId: String(row.productId),
      productName: row.productName,
      productSlug: row.productSlug,
      imageUrl: row.imageUrl,
      size: { id: String(row.sizeId), system: row.sizeSystem, value: row.sizeValue },
      color: { id: String(row.colorId), name: row.colorName, hex: row.colorHex },
      quantity: Number(row.quantity),
      unitPrice: row.unitPrice,
      subtotal: row.lineSubtotal,
      availableStock: row.availableStock,
      isActive: Boolean(row.isActive),
    };
  });
  return { status: 'success', items, itemCount: items.length, subtotal: centsToDecimal(subtotalCents) };
}

async function getCart(request, response, next) {
  try {
    return response.status(200).json(await getCartData(customerId(request)));
  } catch (error) {
    return next(error);
  }
}

async function lockInventoryVariant(connection, selection) {
  const [rows] = await connection.execute(
    `SELECT i.id, i.stock_quantity AS stockQuantity, i.reserved_quantity AS reservedQuantity
     FROM inventory i
     JOIN products p ON p.id = i.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     JOIN product_sizes ps ON ps.id = i.product_size_id AND ps.product_id = i.product_id
     JOIN product_colors pc ON pc.id = i.product_color_id AND pc.product_id = i.product_id
     WHERE i.product_id = ? AND ps.id = ? AND pc.id = ? AND p.is_active = 1
       AND (p.category_id IS NULL OR c.is_active = 1)
     FOR UPDATE`,
    [selection.productId, selection.sizeId, selection.colorId],
  );
  return rows[0];
}

async function lockCartInventory(connection, inventoryId) {
  const [rows] = await connection.execute(
    `SELECT i.id, i.stock_quantity AS stockQuantity, i.reserved_quantity AS reservedQuantity,
            p.is_active AS isActive, p.category_id AS categoryId, c.is_active AS categoryIsActive
     FROM inventory i
     JOIN products p ON p.id = i.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE i.id = ?
     FOR UPDATE`,
    [inventoryId],
  );
  return rows[0];
}

function availableCents(inventory) {
  return decimalToCents(inventory.stockQuantity) - decimalToCents(inventory.reservedQuantity);
}

async function addCartItem(request, response, next) {
  let input;
  try {
    input = validateItemBody(request.body, true);
    const userId = customerId(request);
    await withTransaction(async (connection) => {
      await lockCustomer(connection, userId);
      const inventory = await lockInventoryVariant(connection, input);
      if (!inventory) throw new HttpError(404, 'Active product size and colour combination was not found.');

      const [cartRows] = await connection.execute(
        'SELECT id, quantity FROM cart_items WHERE user_id = ? AND inventory_id = ? FOR UPDATE',
        [userId, inventory.id],
      );
      const previousQuantity = cartRows.length ? parseQuantity(String(cartRows[0].quantity)) : 0;
      if (previousQuantity === null) throw new HttpError(409, 'Existing cart quantity is invalid; remove the item and add it again.');
      const nextQuantity = previousQuantity + input.quantity;
      if (nextQuantity > 1000000) throw new HttpError(400, 'Cart quantity cannot exceed 1000000.');
      if (BigInt(nextQuantity) * 100n > availableCents(inventory)) {
        throw new HttpError(409, 'Requested quantity exceeds available stock.');
      }

      if (cartRows.length) {
        await connection.execute('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?',
          [quantityToDecimal(nextQuantity), cartRows[0].id, userId]);
      } else {
        await connection.execute('INSERT INTO cart_items (user_id, inventory_id, quantity) VALUES (?, ?, ?)',
          [userId, inventory.id, quantityToDecimal(input.quantity)]);
      }
    });
    return response.status(200).json(await getCartData(userId));
  } catch (error) {
    return next(error);
  }
}

async function updateCartItem(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Cart item id must be a positive integer.');
    const { quantity } = validateItemBody(request.body, false);
    const userId = customerId(request);

    await withTransaction(async (connection) => {
      await lockCustomer(connection, userId);
      const [items] = await connection.execute(
        'SELECT inventory_id AS inventoryId FROM cart_items WHERE id = ? AND user_id = ? LIMIT 1', [id, userId],
      );
      if (items.length === 0) throw new HttpError(404, 'Cart item not found.');
      const inventory = await lockCartInventory(connection, items[0].inventoryId);
      if (!inventory || !inventory.isActive || (inventory.categoryId !== null && !inventory.categoryIsActive)) {
        throw new HttpError(409, 'This product variant is no longer available.');
      }
      if (BigInt(quantity) * 100n > availableCents(inventory)) {
        throw new HttpError(409, 'Requested quantity exceeds available stock.');
      }
      await connection.execute('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?',
        [quantityToDecimal(quantity), id, userId]);
    });
    return response.status(200).json(await getCartData(userId));
  } catch (error) {
    return next(error);
  }
}

async function removeCartItem(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Cart item id must be a positive integer.');
    const userId = customerId(request);
    await withTransaction(async (connection) => {
      await lockCustomer(connection, userId);
      const [result] = await connection.execute('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [id, userId]);
      if (result.affectedRows === 0) throw new HttpError(404, 'Cart item not found.');
    });
    return response.status(200).json(await getCartData(userId));
  } catch (error) {
    return next(error);
  }
}

async function clearCart(request, response, next) {
  try {
    const userId = customerId(request);
    await withTransaction(async (connection) => {
      await lockCustomer(connection, userId);
      await connection.execute('DELETE FROM cart_items WHERE user_id = ?', [userId]);
    });
    return response.status(200).json({ status: 'success', items: [], itemCount: 0, subtotal: '0.00' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getCart, addCartItem, updateCartItem, removeCartItem, clearCart };
