const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { parseId } = require('../utils/values');
const { orderSummarySelect, mapOrder, getOrderDetails, validateCheckout, createOrder: createOrderRecord } = require('../services/order.service');

function customerId(request) {
  return String(request.authenticatedUser.id);
}

async function createOrder(request, response, next) {
  try {
    const input = validateCheckout(request.body);
    const result = await createOrderRecord(customerId(request), input);
    const order = await getOrderDetails(pool, result.id, customerId(request));
    return response.status(201).json({ status: 'success', message: 'Order created.', order });
  } catch (error) {
    return next(error);
  }
}

async function getOrderHistory(request, response, next) {
  try {
    const [rows] = await pool.execute(
      `${orderSummarySelect} WHERE o.user_id = ? ORDER BY o.created_at DESC, o.id DESC`,
      [customerId(request)],
    );
    return response.status(200).json({ status: 'success', orders: rows.map(mapOrder) });
  } catch (error) {
    return next(error);
  }
}

async function getCustomerOrder(request, response, next) {
  try {
    const id = parseId(request.params.id);
    if (!id) throw new HttpError(400, 'Order id must be a positive integer.');
    const order = await getOrderDetails(pool, id, customerId(request));
    if (!order) throw new HttpError(404, 'Order not found.');
    return response.status(200).json({ status: 'success', order });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createOrder, getOrderHistory, getCustomerOrder };
