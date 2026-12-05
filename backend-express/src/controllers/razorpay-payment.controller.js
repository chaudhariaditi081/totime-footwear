const { HttpError } = require('../utils/http-error');
const { getWebhookSecret } = require('../config/razorpay');
const {
  signatureMatches, createGatewayOrder, verifyCustomerPayment, processWebhookEvent,
} = require('../services/razorpay-payment.service');

function customerId(request) {
  return String(request.authenticatedUser.id);
}

async function createOrder(request, response, next) {
  try {
    if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body) ||
        Object.keys(request.body).some((key) => key !== 'orderId')) {
      throw new HttpError(400, 'Request body must contain only orderId.');
    }
    const result = await createGatewayOrder(customerId(request), request.body.orderId);
    return response.status(201).json({ status: 'success', ...result });
  } catch (error) { return next(error); }
}

async function verifyPayment(request, response, next) {
  try {
    const result = await verifyCustomerPayment(customerId(request), request.body);
    return response.status(200).json({ status: 'success', message: 'Payment verified.', ...result });
  } catch (error) { return next(error); }
}

async function webhook(request, response, next) {
  try {
    const secret = getWebhookSecret();
    if (!secret) throw new HttpError(503, 'Razorpay webhook verification is not configured.');
    if (!Buffer.isBuffer(request.body)) throw new HttpError(400, 'Webhook body is invalid.');
    const signature = request.get('x-razorpay-signature') || '';
    if (!signatureMatches(secret, request.body, signature)) throw new HttpError(400, 'Webhook signature is invalid.');
    let eventBody;
    try { eventBody = JSON.parse(request.body.toString('utf8')); }
    catch { throw new HttpError(400, 'Webhook body must contain valid JSON.'); }
    if (typeof eventBody.event !== 'string') throw new HttpError(400, 'Webhook event is missing.');
    if (['payment.captured', 'payment.failed', 'order.paid'].includes(eventBody.event)) {
      await processWebhookEvent(eventBody.event, eventBody.payload);
    }
    return response.status(200).json({ status: 'ok' });
  } catch (error) { return next(error); }
}

module.exports = { createOrder, verifyPayment, webhook };
