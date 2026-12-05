const crypto = require('node:crypto');
const { pool } = require('../config/database');
const { getRazorpayClient } = require('../config/razorpay');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId, decimalToCents, centsToDecimal } = require('../utils/values');

function signatureMatches(secret, message, signature) {
  if (typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac('sha256', secret).update(message).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

function amountInPaise(decimalAmount) {
  const cents = decimalToCents(decimalAmount);
  if (cents <= 0n || cents > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new HttpError(409, 'This order amount is not eligible for online payment.');
  }
  return Number(cents);
}

function validateOrderId(value) {
  const id = parseId(value);
  if (!id) throw new HttpError(400, 'orderId must be a positive integer.');
  return id;
}

function validatePaymentInput(body, expectedFields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }
  const unknown = Object.keys(body).find((key) => !expectedFields.includes(key));
  if (unknown) throw new HttpError(400, `Unsupported payment field: ${unknown}.`);
  for (const field of expectedFields) {
    if (typeof body[field] !== 'string' || !body[field].trim() || body[field].length > 200) {
      throw new HttpError(400, `${field} is required.`);
    }
  }
}

async function createGatewayOrder(userId, rawOrderId) {
  const orderId = validateOrderId(rawOrderId);
  const client = getRazorpayClient();
  if (!client) throw new HttpError(503, 'Razorpay Test Mode is not configured on the server.');

  return withTransaction(async (connection) => {
    const [orders] = await connection.execute(
      `SELECT id, order_number AS orderNumber, payment_method AS paymentMethod,
              payment_status AS paymentStatus, order_status AS orderStatus,
              total_amount AS totalAmount, currency
       FROM orders WHERE id = ? AND user_id = ? FOR UPDATE`,
      [orderId, userId],
    );
    const order = orders[0];
    if (!order) throw new HttpError(404, 'Order not found.');
    if (order.paymentMethod !== 'RAZORPAY' || order.orderStatus !== 'PENDING' ||
        !['PENDING', 'FAILED'].includes(order.paymentStatus)) {
      throw new HttpError(409, 'This order is not eligible for Razorpay payment.');
    }
    if (order.currency !== 'INR') throw new HttpError(409, 'Only INR payments are supported.');

    const [attempts] = await connection.execute(
      `SELECT id, payment_status AS paymentStatus, gateway_order_id AS gatewayOrderId,
              amount, currency
       FROM payments
       WHERE order_id = ? AND payment_method = 'RAZORPAY'
       ORDER BY id DESC FOR UPDATE`,
      [orderId],
    );
    const active = attempts.find((attempt) => ['PENDING', 'AUTHORIZED'].includes(attempt.paymentStatus) && attempt.gatewayOrderId);
    const paise = amountInPaise(order.totalAmount);
    if (active) {
      if (decimalToCents(active.amount) !== BigInt(paise) || active.currency !== order.currency) {
        throw new HttpError(409, 'The saved payment attempt does not match the order amount.');
      }
      return { keyId: process.env.RAZORPAY_KEY_ID, razorpayOrderId: active.gatewayOrderId,
        amount: paise, currency: order.currency };
    }
    if (attempts.some((attempt) => attempt.paymentStatus === 'CAPTURED') || order.paymentStatus === 'CAPTURED') {
      throw new HttpError(409, 'This order has already been paid.');
    }

    let gatewayOrder;
    try {
      gatewayOrder = await client.orders.create({
        amount: paise,
        currency: order.currency,
        receipt: `tt-${order.orderNumber}`.slice(0, 40),
        notes: { local_order_id: String(order.id) },
      });
    } catch (_error) {
      throw new HttpError(502, 'Razorpay could not create a payment order. Please try again.');
    }
    if (!gatewayOrder?.id || gatewayOrder.amount !== paise || gatewayOrder.currency !== order.currency) {
      throw new HttpError(502, 'Razorpay returned an invalid payment order.');
    }

    const pendingWithoutGateway = attempts.find((attempt) => attempt.paymentStatus === 'PENDING' && !attempt.gatewayOrderId);
    if (pendingWithoutGateway) {
      await connection.execute(
        `UPDATE payments SET gateway_order_id = ?, amount = ?, currency = ?, idempotency_key = ?
         WHERE id = ? AND payment_status = 'PENDING' AND gateway_order_id IS NULL`,
        [gatewayOrder.id, centsToDecimal(BigInt(paise)), order.currency, crypto.randomUUID(), pendingWithoutGateway.id],
      );
    } else {
      await connection.execute(
        `INSERT INTO payments (order_id, payment_method, payment_status, amount, currency,
                               gateway_order_id, idempotency_key)
         VALUES (?, 'RAZORPAY', 'PENDING', ?, ?, ?, ?)`,
        [order.id, centsToDecimal(BigInt(paise)), order.currency, gatewayOrder.id, crypto.randomUUID()],
      );
    }
    await connection.execute(
      `UPDATE orders SET payment_status = 'PENDING' WHERE id = ? AND payment_status IN ('PENDING', 'FAILED')`,
      [order.id],
    );
    return { keyId: process.env.RAZORPAY_KEY_ID, razorpayOrderId: gatewayOrder.id,
      amount: paise, currency: order.currency };
  });
}

async function findOwnedPayment(userId, gatewayOrderId) {
  const [rows] = await pool.execute(
    `SELECT p.id AS paymentRowId, p.order_id AS orderId, p.payment_status AS paymentStatus,
            p.amount, p.currency, p.gateway_order_id AS gatewayOrderId,
            o.user_id AS userId, o.order_status AS orderStatus, o.payment_status AS orderPaymentStatus
     FROM payments p JOIN orders o ON o.id = p.order_id
     WHERE p.gateway_order_id = ? AND p.payment_method = 'RAZORPAY' AND o.user_id = ? LIMIT 1`,
    [gatewayOrderId, userId],
  );
  if (!rows[0]) throw new HttpError(404, 'Payment order not found.');
  return rows[0];
}

function assertCapturedPayment(payment, localPayment) {
  if (!payment || payment.order_id !== localPayment.gatewayOrderId || payment.status !== 'captured' ||
      Number(payment.amount) !== amountInPaise(localPayment.amount) || payment.currency !== localPayment.currency) {
    throw new HttpError(409, 'Razorpay has not confirmed a captured payment for this order.');
  }
}

async function markCaptured(localPayment, gatewayPayment) {
  assertCapturedPayment(gatewayPayment, localPayment);
  await withTransaction(async (connection) => {
    // Lock order then payment consistently with create-order to avoid lock inversion.
    const [orderRows] = await connection.execute(
      `SELECT id, payment_status AS paymentStatus, order_status AS orderStatus
       FROM orders WHERE id = ? FOR UPDATE`,
      [localPayment.orderId],
    );
    const [lockedRows] = await connection.execute(
      `SELECT id AS paymentRowId, order_id AS orderId, payment_status AS paymentStatus,
              amount, currency, gateway_order_id AS gatewayOrderId
       FROM payments WHERE id = ? AND order_id = ? FOR UPDATE`,
      [localPayment.paymentRowId, localPayment.orderId],
    );
    const current = lockedRows[0];
    if (!current || !orderRows[0]) throw new HttpError(404, 'Payment order not found.');
    if (orderRows[0].paymentStatus === 'CAPTURED' && current.paymentStatus === 'CAPTURED') return;
    assertCapturedPayment(gatewayPayment, current);
    await connection.execute(
      `UPDATE payments
       SET payment_status = 'CAPTURED', gateway_payment_id = ?, failure_code = NULL,
           failure_message = NULL, paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP(6))
       WHERE id = ? AND payment_status <> 'CAPTURED'`,
      [gatewayPayment.id, current.paymentRowId],
    );
    await connection.execute(
      `UPDATE orders SET payment_status = 'CAPTURED',
         order_status = CASE WHEN order_status = 'PENDING' THEN 'CONFIRMED' ELSE order_status END
       WHERE id = ? AND payment_status <> 'CAPTURED'`,
      [current.orderId],
    );
  });
}

async function verifyCustomerPayment(userId, body) {
  validatePaymentInput(body, ['razorpay_payment_id', 'razorpay_order_id', 'razorpay_signature']);
  const client = getRazorpayClient();
  if (!client) throw new HttpError(503, 'Razorpay Test Mode is not configured on the server.');
  const paymentId = body.razorpay_payment_id.trim();
  const gatewayOrderId = body.razorpay_order_id.trim();
  const signature = body.razorpay_signature.trim();
  const localPayment = await findOwnedPayment(userId, gatewayOrderId);
  if (!signatureMatches(process.env.RAZORPAY_KEY_SECRET,
    `${localPayment.gatewayOrderId}|${paymentId}`, signature)) {
    throw new HttpError(400, 'Payment signature is invalid.');
  }
  if (localPayment.orderPaymentStatus === 'CAPTURED') throw new HttpError(409, 'This order has already been paid.');

  let gatewayPayment;
  try { gatewayPayment = await client.payments.fetch(paymentId); }
  catch (_error) { throw new HttpError(502, 'Could not verify the payment status with Razorpay.'); }
  assertCapturedPayment(gatewayPayment, localPayment);
  await markCaptured(localPayment, gatewayPayment);
  return { orderId: String(localPayment.orderId), paymentStatus: 'CAPTURED' };
}

async function getPaymentByGatewayOrder(gatewayOrderId, connection = pool) {
  const [rows] = await connection.execute(
    `SELECT p.id AS paymentRowId, p.order_id AS orderId, p.payment_status AS paymentStatus,
            p.amount, p.currency, p.gateway_order_id AS gatewayOrderId,
            o.payment_status AS orderPaymentStatus, o.order_status AS orderStatus
     FROM payments p JOIN orders o ON o.id = p.order_id
     WHERE p.gateway_order_id = ? AND p.payment_method = 'RAZORPAY' LIMIT 1`,
    [gatewayOrderId],
  );
  return rows[0] || null;
}

async function markFailed(localPayment, gatewayPayment) {
  if (!gatewayPayment || gatewayPayment.order_id !== localPayment.gatewayOrderId ||
      gatewayPayment.status !== 'failed' || Number(gatewayPayment.amount) !== amountInPaise(localPayment.amount) ||
      gatewayPayment.currency !== localPayment.currency) return;
  await withTransaction(async (connection) => {
    // Keep the same order->payment lock order as checkout and payment capture.
    const [orderRows] = await connection.execute(
      `SELECT id, payment_status AS paymentStatus FROM orders WHERE id = ? FOR UPDATE`,
      [localPayment.orderId],
    );
    const [rows] = await connection.execute(
      `SELECT id, order_id AS orderId, payment_status AS paymentStatus
       FROM payments WHERE id = ? AND order_id = ? FOR UPDATE`,
      [localPayment.paymentRowId, localPayment.orderId],
    );
    if (!rows[0] || !orderRows[0] || ['CAPTURED', 'FAILED'].includes(rows[0].paymentStatus)) return;
    await connection.execute(
      `UPDATE payments SET payment_status = 'FAILED', gateway_payment_id = ?,
              failure_code = ?, failure_message = ?
       WHERE id = ? AND payment_status IN ('PENDING', 'AUTHORIZED')`,
      [gatewayPayment.id, gatewayPayment.error_code || null,
        typeof gatewayPayment.error_description === 'string' ? gatewayPayment.error_description.slice(0, 500) : null,
        rows[0].id],
    );
    const [pending] = await connection.execute(
      `SELECT COUNT(*) AS count FROM payments
       WHERE order_id = ? AND payment_method = 'RAZORPAY' AND payment_status IN ('PENDING', 'AUTHORIZED')`,
      [rows[0].orderId],
    );
    if (Number(pending[0].count) === 0) {
      await connection.execute(
        `UPDATE orders SET payment_status = 'FAILED' WHERE id = ? AND payment_status = 'PENDING'`,
        [rows[0].orderId],
      );
    }
  });
}

async function processWebhookEvent(eventName, payload) {
  const client = getRazorpayClient();
  if (!client) throw new HttpError(503, 'Razorpay Test Mode is not configured on the server.');
  if (eventName === 'payment.captured' || eventName === 'payment.failed') {
    const paymentId = payload?.payment?.entity?.id;
    const gatewayOrderId = payload?.payment?.entity?.order_id;
    if (typeof paymentId !== 'string' || typeof gatewayOrderId !== 'string') return;
    const localPayment = await getPaymentByGatewayOrder(gatewayOrderId);
    if (!localPayment) return;
    let gatewayPayment;
    try { gatewayPayment = await client.payments.fetch(paymentId); }
    catch (_error) { throw new HttpError(502, 'Could not reconcile the Razorpay webhook event.'); }
    if (eventName === 'payment.captured' && gatewayPayment.status === 'captured') {
      await markCaptured(localPayment, gatewayPayment);
    } else if (eventName === 'payment.failed' && gatewayPayment.status === 'failed') {
      await markFailed(localPayment, gatewayPayment);
    }
    return;
  }

  if (eventName === 'order.paid') {
    const gatewayOrderId = payload?.payload?.order?.entity?.id;
    if (typeof gatewayOrderId !== 'string') return;
    const localPayment = await getPaymentByGatewayOrder(gatewayOrderId);
    if (!localPayment) return;
    let gatewayOrder;
    let gatewayPayments;
    try {
      [gatewayOrder, gatewayPayments] = await Promise.all([
        client.orders.fetch(gatewayOrderId), client.orders.fetchPayments(gatewayOrderId),
      ]);
    } catch (_error) { throw new HttpError(502, 'Could not reconcile the Razorpay webhook event.'); }
    if (gatewayOrder.status !== 'paid' || gatewayOrder.amount !== amountInPaise(localPayment.amount) ||
        gatewayOrder.currency !== localPayment.currency) return;
    const captured = gatewayPayments.items?.find((payment) => payment.status === 'captured' &&
      payment.order_id === gatewayOrderId && Number(payment.amount) === amountInPaise(localPayment.amount) &&
      payment.currency === localPayment.currency);
    if (!captured) return;
    const verifiedPayment = await client.payments.fetch(captured.id);
    if (verifiedPayment.status === 'captured') await markCaptured(localPayment, verifiedPayment);
  }
}

module.exports = {
  signatureMatches, createGatewayOrder, verifyCustomerPayment,
  getPaymentByGatewayOrder, markCaptured, markFailed, processWebhookEvent,
};
