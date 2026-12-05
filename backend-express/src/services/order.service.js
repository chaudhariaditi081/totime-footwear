const crypto = require('node:crypto');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId, parseQuantity, decimalToCents, centsToDecimal, quantityToDecimal } = require('../utils/values');
const { addOrderStatusHistory } = require('./order-events.service');
const { insertInventoryMovement } = require('./inventory-movement.service');
const { getStoreSettings, LEGACY_CHECKOUT_SETTINGS } = require('./store-settings.service');

const orderSummarySelect = `SELECT o.id, o.order_number AS orderNumber, o.user_id AS userId,
                                   o.customer_name AS customerName, o.customer_email AS customerEmail,
                                   o.customer_phone AS customerPhone, o.shipping_address_snapshot AS shippingAddress,
                                   o.billing_address_snapshot AS billingAddress, o.order_status AS orderStatus,
                                   o.payment_status AS paymentStatus, o.payment_method AS paymentMethod,
                                   o.currency, o.subtotal, o.shipping_amount AS shippingAmount,
                                   o.discount_amount AS discountAmount, o.total_amount AS totalAmount,
                                   o.customer_note AS customerNote, o.expected_delivery_at AS expectedDeliveryAt,
                                   o.created_at AS createdAt, o.updated_at AS updatedAt
                            FROM orders o`;

function parseSnapshot(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return null; }
}

function mapOrder(row) {
  return {
    id: String(row.id),
    orderNumber: row.orderNumber,
    userId: row.userId === null ? null : String(row.userId),
    customer: { id: row.userId === null ? null : String(row.userId), name: row.customerName, email: row.customerEmail, phone: row.customerPhone },
    shippingAddress: parseSnapshot(row.shippingAddress),
    billingAddress: parseSnapshot(row.billingAddress),
    orderStatus: row.orderStatus,
    paymentStatus: row.paymentStatus,
    paymentMethod: row.paymentMethod,
    currency: row.currency,
    subtotal: row.subtotal,
    shippingAmount: row.shippingAmount,
    discountAmount: row.discountAmount,
    totalAmount: row.totalAmount,
    customerNote: row.customerNote,
    expectedDeliveryAt: row.expectedDeliveryAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...(row.internalNote === undefined ? {} : { internalNote: row.internalNote }),
  };
}

async function getOrderDetails(connection, orderId, ownerId) {
  const condition = ownerId === null ? 'o.id = ?' : 'o.id = ? AND o.user_id = ?';
  const parameters = ownerId === null ? [orderId] : [orderId, ownerId];
  const [rows] = await connection.execute(`${orderSummarySelect} WHERE ${condition} LIMIT 1`, parameters);
  if (rows.length === 0) return null;

  const [itemRows] = await connection.execute(
    `SELECT id, product_id AS productId, inventory_id AS inventoryId,
            product_name_snapshot AS productName, sku_snapshot AS sku,
            size_snapshot AS size, size_system_snapshot AS sizeSystem,
            color_name_snapshot AS colorName, quantity, unit_price AS unitPrice, line_total AS lineTotal
     FROM order_items WHERE order_id = ? ORDER BY id ASC`,
    [orderId],
  );
  const [paymentRows] = await connection.execute(
    `SELECT p.id, p.payment_method AS paymentMethod, p.payment_status AS paymentStatus,
            p.amount, p.currency, p.created_at AS createdAt,
            p.customer_payment_reference AS customerPaymentReference,
            p.verification_status AS verificationStatus, p.verification_note AS verificationNote,
            p.rejection_reason AS rejectionReason, p.reviewed_at AS reviewedAt,
            reviewer.full_name AS reviewerName
     FROM payments p LEFT JOIN users reviewer ON reviewer.id = p.reviewed_by
     WHERE p.order_id = ? ORDER BY p.created_at ASC, p.id ASC`,
    [orderId],
  );

  return {
    ...mapOrder(rows[0]),
    items: itemRows.map((item) => ({
      id: String(item.id),
      productId: item.productId === null ? null : String(item.productId),
      inventoryId: item.inventoryId === null ? null : String(item.inventoryId),
      productName: item.productName,
      sku: item.sku,
      size: item.size,
      sizeValue: item.size,
      sizeSystem: item.sizeSystem,
      colorName: item.colorName,
      quantity: Number(item.quantity),
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    payments: paymentRows.map((payment) => ({
      id: String(payment.id),
      paymentMethod: payment.paymentMethod,
      paymentStatus: payment.paymentStatus,
      amount: payment.amount,
      currency: payment.currency,
      createdAt: payment.createdAt,
      customerPaymentReference: payment.customerPaymentReference,
      verificationStatus: payment.verificationStatus,
      ...(ownerId === null ? {
        verificationNote: payment.verificationNote,
        rejectionReason: payment.rejectionReason,
        reviewedAt: payment.reviewedAt,
        reviewerName: payment.reviewerName,
      } : {}),
    })),
  };
}

function validateCheckout(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Request body must be a JSON object.');
  const allowed = new Set(['shippingAddressId', 'billingAddressId', 'paymentMethod', 'customerNote', 'paymentReference']);
  const unknown = Object.keys(body).find((key) => !allowed.has(key));
  if (unknown) throw new HttpError(400, `Unsupported checkout field: ${unknown}.`);

  const shippingAddressId = parseId(body.shippingAddressId);
  if (!shippingAddressId) throw new HttpError(400, 'shippingAddressId is required and must be a positive integer.');
  const billingAddressId = body.billingAddressId === undefined || body.billingAddressId === null
    ? null : parseId(body.billingAddressId);
  if (body.billingAddressId !== undefined && body.billingAddressId !== null && !billingAddressId) {
    throw new HttpError(400, 'billingAddressId must be a positive integer or null.');
  }
  const paymentMethod = body.paymentMethod === undefined ? 'COD' : body.paymentMethod;
  if (!['COD', 'RAZORPAY', 'UPI'].includes(paymentMethod)) throw new HttpError(400, 'paymentMethod must be COD, RAZORPAY, or UPI.');
  let paymentReference = body.paymentReference ?? null;
  if (paymentReference !== null) {
    if (typeof paymentReference !== 'string' || paymentReference.trim().length > 80) {
      throw new HttpError(400, 'paymentReference must be text up to 80 characters or null.');
    }
    paymentReference = paymentReference.trim() || null;
  }
  if (paymentMethod === 'UPI' && !paymentReference) {
    throw new HttpError(400, 'paymentReference is required for UPI orders.');
  }
  let customerNote = body.customerNote ?? null;
  if (customerNote !== null) {
    if (typeof customerNote !== 'string' || customerNote.length > 1000) {
      throw new HttpError(400, 'customerNote must be at most 1000 characters or null.');
    }
    customerNote = customerNote.trim() || null;
  }
  return { shippingAddressId, billingAddressId, paymentMethod, customerNote, paymentReference };
}

async function lockCustomer(connection, userId) {
  const [users] = await connection.execute(
    `SELECT id, full_name AS fullName, email, phone
     FROM users WHERE id = ? AND account_status = 'ACTIVE' FOR UPDATE`,
    [userId],
  );
  if (users.length === 0) throw new HttpError(401, 'The customer account is unavailable.');
  return users[0];
}

async function getOwnedAddress(connection, addressId, userId) {
  const [rows] = await connection.execute(
    `SELECT id, address_label AS addressLabel, recipient_name AS recipientName, phone,
            address_line1 AS addressLine1, address_line2 AS addressLine2, locality, city, state,
            postal_code AS postalCode, country_code AS countryCode
     FROM addresses WHERE id = ? AND user_id = ? FOR UPDATE`,
    [addressId, userId],
  );
  if (rows.length === 0) throw new HttpError(400, 'Selected delivery address does not belong to this customer.');
  return rows[0];
}

function addressSnapshot(address) {
  return {
    addressLabel: address.addressLabel,
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2,
    locality: address.locality,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    countryCode: address.countryCode,
  };
}

async function lockCheckoutVariant(connection, inventoryId) {
  const [rows] = await connection.execute(
    `SELECT i.id, i.product_id AS productId, i.sku, i.stock_quantity AS stockQuantity,
            i.reserved_quantity AS reservedQuantity,
            p.name AS productName, p.base_price AS unitPrice,
            ps.size_system AS sizeSystem, ps.size_value AS sizeValue,
            pc.color_name AS colorName,
            p.category_id AS categoryId, c.is_active AS categoryIsActive,
            p.is_active AS productIsActive
     FROM inventory i
     JOIN products p ON p.id = i.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     JOIN product_sizes ps ON ps.id = i.product_size_id AND ps.product_id = i.product_id
     JOIN product_colors pc ON pc.id = i.product_color_id AND pc.product_id = i.product_id
     WHERE i.id = ? FOR UPDATE`,
    [inventoryId],
  );
  return rows[0];
}

function makeOrderNumber() {
  return `TT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

async function createOrder(userId, input) {
  return withTransaction(async (connection) => {
    let settings;
    try {
      settings = await getStoreSettings(connection);
    } catch (error) {
      if (error.code !== 'ER_NO_SUCH_TABLE') throw error;
      settings = LEGACY_CHECKOUT_SETTINGS;
    }
    if (!settings) throw new HttpError(503, 'Store settings are not configured.');
    if (!settings.serviceAvailable) throw new HttpError(409, 'Ordering is temporarily unavailable. Please try again later.');
    if (input.paymentMethod === 'COD' && !settings.codEnabled) throw new HttpError(409, 'Cash on Delivery is currently unavailable.');
    if (input.paymentMethod === 'UPI' && !settings.upiEnabled) throw new HttpError(409, 'Manual UPI payment is currently unavailable.');

    const customer = await lockCustomer(connection, userId);
    const shippingAddress = await getOwnedAddress(connection, input.shippingAddressId, userId);
    const billingAddress = input.billingAddressId
      ? await getOwnedAddress(connection, input.billingAddressId, userId) : null;

    const [cartRows] = await connection.execute(
      'SELECT id, inventory_id AS inventoryId, quantity FROM cart_items WHERE user_id = ? ORDER BY inventory_id ASC FOR UPDATE',
      [userId],
    );
    if (cartRows.length === 0) throw new HttpError(400, 'Your cart is empty.');

    const lineItems = [];
    let subtotalCents = 0n;
    for (const cartRow of cartRows) {
      const inventory = await lockCheckoutVariant(connection, String(cartRow.inventoryId));
      if (!inventory || !inventory.productIsActive || (inventory.categoryId !== null && !inventory.categoryIsActive)) {
        throw new HttpError(409, 'A product in your cart is no longer available.');
      }
      const quantity = parseQuantity(String(cartRow.quantity));
      if (quantity === null) throw new HttpError(409, 'A cart item has an invalid quantity.');
      const available = decimalToCents(inventory.stockQuantity) - decimalToCents(inventory.reservedQuantity);
      if (BigInt(quantity) * 100n > available) {
        throw new HttpError(409, `Insufficient stock for ${inventory.productName}.`);
      }
      const unitPriceCents = decimalToCents(inventory.unitPrice);
      const lineTotalCents = unitPriceCents * BigInt(quantity);
      subtotalCents += lineTotalCents;
      if (subtotalCents > 999999999999n) throw new HttpError(409, 'Cart total exceeds the supported order amount.');
      lineItems.push({ inventory, quantity, unitPriceCents, lineTotalCents });
    }

    const subtotal = centsToDecimal(subtotalCents);
    const deliveryChargeCents = decimalToCents(settings.deliveryCharge);
    const freeThresholdCents = settings.freeDeliveryThreshold === null
      ? null : decimalToCents(settings.freeDeliveryThreshold);
    const shippingCents = freeThresholdCents !== null && subtotalCents >= freeThresholdCents
      ? 0n : deliveryChargeCents;
    const shippingAmount = centsToDecimal(shippingCents);
    const totalAmount = centsToDecimal(subtotalCents + shippingCents);
    const estimatedDeliveryDays = Number(settings.estimatedDeliveryDays);
    if (!Number.isInteger(estimatedDeliveryDays) || estimatedDeliveryDays < 1 || estimatedDeliveryDays > 90) {
      throw new HttpError(503, 'Store delivery settings are invalid.');
    }
    const shippingSnapshot = addressSnapshot(shippingAddress);
    const billingSnapshot = billingAddress ? addressSnapshot(billingAddress) : null;
    const orderNumber = makeOrderNumber();
    const [orderResult] = await connection.execute(
      `INSERT INTO orders
         (order_number, user_id, shipping_address_id, billing_address_id, customer_name, customer_email,
          customer_phone, shipping_address_snapshot, billing_address_snapshot, order_status, payment_status,
          payment_method, currency, subtotal, shipping_amount, discount_amount, total_amount, customer_note,
          expected_delivery_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'PENDING', ?, 'INR', ?, ?, 0.00, ?, ?,
          DATE_ADD(CURRENT_DATE, INTERVAL ${estimatedDeliveryDays} DAY))`,
      [orderNumber, userId, input.shippingAddressId, input.billingAddressId,
        shippingAddress.recipientName, customer.email, shippingAddress.phone,
        JSON.stringify(shippingSnapshot), billingSnapshot ? JSON.stringify(billingSnapshot) : null,
        input.paymentMethod,
        subtotal, shippingAmount, totalAmount, input.customerNote],
    );
    const orderId = String(orderResult.insertId);
    await addOrderStatusHistory(connection, {
      orderId, previousStatus: null, newStatus: 'PENDING', changedBy: userId, note: 'Order placed.',
    });

    for (const line of lineItems) {
      const quantityDecimal = quantityToDecimal(line.quantity);
      const [stockUpdate] = await connection.execute(
        `UPDATE inventory
         SET stock_quantity = stock_quantity - ?
         WHERE id = ? AND stock_quantity - reserved_quantity >= ?`,
        [quantityDecimal, line.inventory.id, quantityDecimal],
      );
      if (stockUpdate.affectedRows !== 1) throw new HttpError(409, `Insufficient stock for ${line.inventory.productName}.`);

      const stockBefore = Number(line.inventory.stockQuantity);
      await insertInventoryMovement(connection, {
        inventory: line.inventory, movementType: 'ORDER_PLACED', before: stockBefore,
        after: stockBefore - line.quantity, quantityChange: -line.quantity,
        referenceType: 'ORDER', referenceId: orderId, note: `Stock deducted for order ${orderNumber}.`,
      });

      await connection.execute(
        `INSERT INTO order_items
           (order_id, product_id, inventory_id, product_name_snapshot, sku_snapshot, size_snapshot,
            size_system_snapshot, color_name_snapshot, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, line.inventory.productId, line.inventory.id, line.inventory.productName, line.inventory.sku,
          line.inventory.sizeValue, line.inventory.sizeSystem, line.inventory.colorName, quantityDecimal,
          centsToDecimal(line.unitPriceCents), centsToDecimal(line.lineTotalCents)],
      );
    }

    await connection.execute(
      `INSERT INTO payments (order_id, payment_method, payment_status, amount, currency,
         customer_payment_reference, verification_status)
       VALUES (?, ?, 'PENDING', ?, 'INR', ?, ?)`,
      [orderId, input.paymentMethod, totalAmount, input.paymentReference,
        input.paymentMethod === 'UPI' ? 'PENDING' : 'NOT_REQUIRED'],
    );
    await connection.execute('DELETE FROM cart_items WHERE user_id = ?', [userId]);
    return { id: orderId, orderNumber };
  });
}

module.exports = {
  orderSummarySelect,
  mapOrder,
  getOrderDetails,
  validateCheckout,
  createOrder,
  lockCustomer,
};
