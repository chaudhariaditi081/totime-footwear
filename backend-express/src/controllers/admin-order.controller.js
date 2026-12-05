const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId } = require('../utils/values');
const { orderSummarySelect, mapOrder, getOrderDetails } = require('../services/order.service');
const { addOrderStatusHistory, addCustomerNotification } = require('../services/order-events.service');
const { insertInventoryMovement } = require('../services/inventory-movement.service');

const ORDER_STATUSES = new Set(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED']);
const STATUS_TRANSITIONS = {
  PENDING: new Set(['CONFIRMED', 'CANCELLED']),
  CONFIRMED: new Set(['PROCESSING', 'CANCELLED']),
  PROCESSING: new Set(['SHIPPED', 'CANCELLED']),
  SHIPPED: new Set(['DELIVERED', 'RETURNED']),
  DELIVERED: new Set(['RETURNED']),
  CANCELLED: new Set(),
  RETURNED: new Set(),
};
const ADMIN_ORDER_SELECT = orderSummarySelect.replace(
  'o.customer_note AS customerNote,',
  'o.customer_note AS customerNote, o.internal_note AS internalNote,',
);

function validateOrderQuery(query) {
  const allowed = new Set(['search', 'status', 'page', 'limit']);
  const unknown = Object.keys(query).find((key) => !allowed.has(key));
  if (unknown) throw new HttpError(400, `Unsupported order filter: ${unknown}.`);
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search.length > 120) throw new HttpError(400, 'Search must be 120 characters or fewer.');
  const status = query.status || '';
  if (status && !ORDER_STATUSES.has(status)) throw new HttpError(400, 'status is not a valid order status.');
  const int = (value, fallback, max, name) => {
    if (value === undefined) return fallback;
    if (!/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > max) {
      throw new HttpError(400, `${name} must be between 1 and ${max}.`);
    }
    return Number(value);
  };
  return { search, status, page: int(query.page, 1, 1000000, 'page'), limit: int(query.limit, 100, 100, 'limit') };
}

async function listOrders(request, response, next) {
  try {
    const filters = validateOrderQuery(request.query);
    const where = [];
    const values = [];
    if (filters.status) { where.push('o.order_status = ?'); values.push(filters.status); }
    if (filters.search) {
      const term = `%${filters.search}%`;
      where.push('(o.order_number LIKE ? OR CAST(o.id AS CHAR) LIKE ? OR o.customer_name LIKE ? OR o.customer_email LIKE ? OR o.customer_phone LIKE ?)');
      values.push(term, term, term, term, term);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [[countRows], [rows]] = await Promise.all([
      pool.execute(`SELECT COUNT(*) AS total FROM orders o ${whereSql}`, values),
      pool.execute(`${ADMIN_ORDER_SELECT} ${whereSql} ORDER BY o.created_at DESC, o.id DESC LIMIT ? OFFSET ?`,
        [...values, filters.limit, (filters.page - 1) * filters.limit]),
    ]);
    const total = Number(countRows[0]?.total || 0);
    return response.status(200).json({
      status: 'success', orders: rows.map(mapOrder),
      pagination: { page: filters.page, limit: filters.limit, total, pages: Math.ceil(total / filters.limit) },
    });
  } catch (error) { return next(error); }
}

async function dashboardStats(_request, response, next) {
  try {
    const [[counts]] = await pool.query(`
      SELECT COUNT(*) AS totalOrders,
             COALESCE(SUM(DATE(created_at) = CURRENT_DATE), 0) AS todaysOrders,
             COALESCE(SUM(order_status = 'PENDING'), 0) AS pendingOrders,
             COALESCE(SUM(order_status = 'DELIVERED'), 0) AS deliveredOrders,
             COALESCE(SUM(order_status = 'CANCELLED'), 0) AS cancelledOrders,
             COALESCE(SUM(CASE WHEN payment_status = 'CAPTURED' THEN total_amount ELSE 0 END), 0) AS totalRevenue
      FROM orders`);
    const [[payments]] = await pool.query(`
      SELECT COALESCE(SUM(p.payment_method = 'UPI' AND p.verification_status = 'PENDING'), 0) AS pendingUpiVerification,
             COALESCE(SUM(p.payment_method = 'COD' AND p.payment_status = 'PENDING' AND o.order_status <> 'CANCELLED'), 0) AS pendingCodCollection
      FROM payments p JOIN orders o ON o.id = p.order_id`);
    return response.status(200).json({
      status: 'success', stats: {
        totalOrders: Number(counts.totalOrders), todaysOrders: Number(counts.todaysOrders),
        pendingOrders: Number(counts.pendingOrders), deliveredOrders: Number(counts.deliveredOrders),
        cancelledOrders: Number(counts.cancelledOrders), totalRevenue: counts.totalRevenue,
        pendingUpiVerification: Number(payments.pendingUpiVerification),
        pendingCodCollection: Number(payments.pendingCodCollection),
      },
    });
  } catch (error) { return next(error); }
}

async function getOrder(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Order id must be a positive integer.');
    const order = await getOrderDetails(pool, id, null);
    if (!order) throw new HttpError(404, 'Order not found.');
    const [history] = await pool.execute(
      `SELECT h.id, h.previous_status AS previousStatus, h.new_status AS newStatus,
              h.change_note AS note, h.created_at AS changedAt, u.full_name AS changedBy
       FROM order_status_history h LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.order_id = ? ORDER BY h.created_at ASC, h.id ASC`, [id],
    );
    order.statusHistory = history;
    return response.status(200).json({ status: 'success', order });
  } catch (error) { return next(error); }
}

async function updateOrderStatus(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Order id must be a positive integer.');
    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)
        || Object.keys(body).some((key) => key !== 'status')
        || typeof body.status !== 'string' || !ORDER_STATUSES.has(body.status)) {
      throw new HttpError(400, 'Provide a valid order status.');
    }

    await withTransaction(async (connection) => {
      const [orders] = await connection.execute(
        `SELECT id, user_id AS userId, order_number AS orderNumber,
                order_status AS orderStatus, payment_status AS paymentStatus
         FROM orders WHERE id = ? FOR UPDATE`, [id],
      );
      if (!orders[0]) throw new HttpError(404, 'Order not found.');
      const order = orders[0];
      if (!STATUS_TRANSITIONS[order.orderStatus]?.has(body.status)) {
        throw new HttpError(409, `Order status cannot change from ${order.orderStatus} to ${body.status}.`);
      }
      if (body.status === 'CANCELLED' && ['AUTHORIZED', 'CAPTURED', 'PARTIALLY_REFUNDED'].includes(order.paymentStatus)) {
        throw new HttpError(409, 'A paid or authorized order must be refunded or voided before cancellation.');
      }

      if (body.status === 'CANCELLED') {
        const [items] = await connection.execute(
          `SELECT inventory_id AS inventoryId, SUM(quantity) AS quantity
           FROM order_items WHERE order_id = ? AND inventory_id IS NOT NULL
           GROUP BY inventory_id ORDER BY inventory_id ASC`, [id],
        );
        for (const item of items) {
          const [inventoryRows] = await connection.execute(
            `SELECT i.id, i.product_id AS productId, p.name AS productName, i.sku,
                    ps.size_system AS sizeSystem, ps.size_value AS sizeValue,
                    pc.color_name AS colorName, i.stock_quantity AS stockQuantity
             FROM inventory i JOIN products p ON p.id = i.product_id
             JOIN product_sizes ps ON ps.id = i.product_size_id AND ps.product_id = i.product_id
             JOIN product_colors pc ON pc.id = i.product_color_id AND pc.product_id = i.product_id
             WHERE i.id = ? FOR UPDATE`, [item.inventoryId],
          );
          if (inventoryRows[0]) {
            const stockBefore = Number(inventoryRows[0].stockQuantity);
            const quantity = Number(item.quantity);
            await connection.execute('UPDATE inventory SET stock_quantity = stock_quantity + ? WHERE id = ?', [quantity, item.inventoryId]);
            await insertInventoryMovement(connection, {
              inventory: inventoryRows[0], movementType: 'CANCEL_RESTOCK', before: stockBefore,
              after: stockBefore + quantity, quantityChange: quantity, adminId: request.authenticatedUser.id,
              referenceType: 'ORDER', referenceId: id, note: `Stock restored when order ${order.orderNumber} was cancelled.`,
            });
          }
        }
      }

      await connection.execute('UPDATE orders SET order_status = ? WHERE id = ?', [body.status, id]);
      await addOrderStatusHistory(connection, {
        orderId: id, previousStatus: order.orderStatus, newStatus: body.status,
        changedBy: request.authenticatedUser.id, note: `Order ${order.orderNumber} status changed to ${body.status}.`,
      });
      const notification = {
        CONFIRMED: ['ORDER_CONFIRMED', 'Order confirmed', `Your order ${order.orderNumber} has been confirmed.`],
        SHIPPED: ['ORDER_SHIPPED', 'Order shipped', `Your order ${order.orderNumber} has been shipped.`],
        DELIVERED: ['ORDER_DELIVERED', 'Order delivered', `Your order ${order.orderNumber} has been delivered.`],
        CANCELLED: ['ORDER_CANCELLED', 'Order cancelled', `Your order ${order.orderNumber} has been cancelled.`],
      }[body.status];
      if (notification) await addCustomerNotification(connection, {
        userId: order.userId, orderId: id, type: notification[0], title: notification[1], message: notification[2],
      });
    });

    const order = await getOrderDetails(pool, id, null);
    return response.status(200).json({ status: 'success', order });
  } catch (error) { return next(error); }
}

async function updateInternalNote(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Order id must be a positive integer.');
    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)
        || Object.keys(body).length !== 1 || typeof body.internalNote !== 'string' || body.internalNote.length > 1000) {
      throw new HttpError(400, 'internalNote must be text up to 1000 characters.');
    }
    const [result] = await pool.execute('UPDATE orders SET internal_note = ? WHERE id = ?', [body.internalNote.trim() || null, id]);
    if (!result.affectedRows) {
      const [rows] = await pool.execute('SELECT id FROM orders WHERE id = ?', [id]);
      if (!rows[0]) throw new HttpError(404, 'Order not found.');
    }
    const order = await getOrderDetails(pool, id, null);
    order.internalNote = body.internalNote.trim();
    return response.status(200).json({ status: 'success', order });
  } catch (error) { return next(error); }
}

async function updatePayment(request, response, next) {
  try {
    const orderId = parseId(request.params.id);
    if (!orderId) throw new HttpError(400, 'Order id must be a positive integer.');
    const body = request.body;
    const allowed = new Set(['action', 'rejectionReason', 'note']);
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !allowed.has(key))) {
      throw new HttpError(400, 'Provide a valid payment action.');
    }
    if (!['VERIFY_UPI', 'REJECT_UPI', 'MARK_COD_PAID'].includes(body.action)) throw new HttpError(400, 'action must be VERIFY_UPI, REJECT_UPI, or MARK_COD_PAID.');
    const reason = body.rejectionReason ?? '';
    const note = body.note ?? '';
    if (typeof reason !== 'string' || reason.trim().length > 500) throw new HttpError(400, 'rejectionReason must be up to 500 characters.');
    if (typeof note !== 'string' || note.trim().length > 1000) throw new HttpError(400, 'note must be up to 1000 characters.');
    if (body.action === 'REJECT_UPI' && Object.hasOwn(body, 'rejectionReason') && !reason.trim()) throw new HttpError(400, 'rejectionReason cannot be empty when supplied.');

    await withTransaction(async (connection) => {
      const [orders] = await connection.execute(
        `SELECT id, user_id AS userId, order_number AS orderNumber, payment_method AS paymentMethod
         FROM orders WHERE id = ? FOR UPDATE`, [orderId],
      );
      if (!orders[0]) throw new HttpError(404, 'Order not found.');
      const order = orders[0];
      const expectedMethod = body.action === 'MARK_COD_PAID' ? 'COD' : 'UPI';
      if (order.paymentMethod !== expectedMethod) throw new HttpError(409, `${body.action === 'MARK_COD_PAID' ? 'COD collection' : 'UPI verification'} is not available for this order.`);
      const [payments] = await connection.execute(
        `SELECT id, amount, payment_status AS paymentStatus, verification_status AS verificationStatus,
                customer_payment_reference AS customerPaymentReference
         FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1 FOR UPDATE`, [orderId],
      );
      const payment = payments[0];
      if (!payment) throw new HttpError(404, 'Payment record not found.');
      if (body.action === 'MARK_COD_PAID') {
        if (payment.paymentStatus !== 'PENDING') throw new HttpError(409, 'Only pending COD collections can be marked paid.');
        await connection.execute(
          `UPDATE payments SET payment_status = 'CAPTURED', paid_at = CURRENT_TIMESTAMP(6),
             verification_note = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP(6)
           WHERE id = ?`, [note.trim() || null, request.authenticatedUser.id, payment.id],
        );
        await connection.execute("UPDATE orders SET payment_status = 'CAPTURED' WHERE id = ?", [orderId]);
        return;
      }

      if (payment.paymentStatus !== 'PENDING' || payment.verificationStatus !== 'PENDING') {
        throw new HttpError(409, 'Only pending UPI payments can be verified or rejected.');
      }
      const verified = body.action === 'VERIFY_UPI';
      await connection.execute(
        `UPDATE payments SET payment_status = ?, verification_status = ?, verification_note = ?,
             rejection_reason = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP(6),
             paid_at = ${verified ? 'CURRENT_TIMESTAMP(6)' : 'NULL'}
         WHERE id = ?`,
        [verified ? 'CAPTURED' : 'FAILED', verified ? 'VERIFIED' : 'REJECTED', note.trim() || null,
          verified ? null : reason.trim() || null, request.authenticatedUser.id, payment.id],
      );
      await connection.execute('UPDATE orders SET payment_status = ? WHERE id = ?', [verified ? 'CAPTURED' : 'FAILED', orderId]);
      await addCustomerNotification(connection, {
        userId: order.userId, orderId, paymentId: payment.id,
        type: verified ? 'UPI_PAYMENT_VERIFIED' : 'UPI_PAYMENT_REJECTED',
        title: verified ? 'UPI payment verified' : 'UPI payment rejected',
        message: verified
          ? `Your UPI payment of ₹${payment.amount} for order ${order.orderNumber} has been verified.`
          : `Your UPI payment for order ${order.orderNumber} was not verified.${reason.trim() ? ` Reason: ${reason.trim()}` : ''}`,
      });
    });
    const order = await getOrderDetails(pool, orderId, null);
    return response.status(200).json({ status: 'success', order });
  } catch (error) { return next(error); }
}

module.exports = { listOrders, dashboardStats, getOrder, updateOrderStatus, updateInternalNote, updatePayment };
