import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { products } from '../src/assets/data/products.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FREE_SHIPPING_ABOVE = 999;

async function loadEnvFile(filename) {
  try {
    const contents = await readFile(path.join(root, filename), 'utf8');
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

await loadEnvFile('.env');
await loadEnvFile('.env.local');
const port = Number(process.env.API_PORT || 3001);

const send = (response, status, body) => {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(body));
};

async function readJson(request) {
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 64_000) throw Object.assign(new Error('Request is too large.'), { status: 413 });
  }
  try {
    return JSON.parse(raw || '{}');
  } catch {
    throw Object.assign(new Error('Invalid request body.'), { status: 400 });
  }
}

function calculateOrder(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    throw Object.assign(new Error('Your bag is empty or has too many line items.'), { status: 400 });
  }
  const lines = items.map((line) => {
    const product = products.find((item) => item.id === Number(line.id));
    const qty = Number(line.qty);
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 20 ||
        !product.sizes.includes(Number(line.size)) || !product.colours.includes(line.colour)) {
      throw Object.assign(new Error('A product in your bag is invalid. Please return to your bag and try again.'), { status: 400 });
    }
    return { id: product.id, name: product.name, price: product.price, size: Number(line.size), colour: line.colour, qty };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const shipping = subtotal >= FREE_SHIPPING_ABOVE ? 0 : 79;
  return { items: lines, subtotal, shipping, total: subtotal + shipping };
}

async function razorpayRequest(endpoint, options = {}) {
  const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret } = process.env;
  if (!keyId || !keySecret) {
    throw Object.assign(new Error('Online payments are not configured. Add Razorpay test keys to .env.local.'), { status: 503 });
  }
  if (/(your_|placeholder|xxxx)/i.test(keyId) || /(your_|placeholder|xxxx)/i.test(keySecret)) {
    throw Object.assign(new Error('Replace the example Razorpay values in .env.local with the real Test Mode key ID and key secret from your Razorpay Dashboard.'), { status: 503 });
  }
  const authorization = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const result = await fetch(`https://api.razorpay.com/v1${endpoint}`, {
    ...options,
    headers: { authorization: `Basic ${authorization}`, 'content-type': 'application/json', ...options.headers },
  });
  const data = await result.json();
  if (!result.ok) {
    const message = data.error?.description || 'The payment provider could not complete the request.';
    throw Object.assign(new Error(message), { status: 502 });
  }
  return data;
}

function isValidCustomer(customer) {
  return customer && ['fullName', 'email', 'phone', 'address', 'city', 'state', 'postalCode']
    .every((field) => typeof customer[field] === 'string' && customer[field].trim().length > 0);
}

const app = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  try {
    if (request.method === 'POST' && url.pathname === '/api/payments/create-order') {
      const body = await readJson(request);
      if (!isValidCustomer(body.customer)) return send(response, 400, { error: 'Complete your delivery details before paying.' });
      const order = calculateOrder(body.items);
      const internalOrderId = `TT${randomBytes(5).toString('hex').toUpperCase()}`;
      const razorpayOrder = await razorpayRequest('/orders', {
        method: 'POST',
        body: JSON.stringify({
          amount: order.total * 100,
          currency: 'INR',
          receipt: internalOrderId,
          notes: { store_order_id: internalOrderId },
        }),
      });
      return send(response, 200, {
        keyId: process.env.RAZORPAY_KEY_ID,
        internalOrderId,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        description: order.items.map((item) => `${item.name} × ${item.qty}`).join(', ').slice(0, 240),
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/payments/verify') {
      const body = await readJson(request);
      const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body.payment || {};
      if (![orderId, paymentId, signature].every((value) => typeof value === 'string')) {
        return send(response, 400, { error: 'Payment verification details are incomplete.' });
      }
      const expected = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
        .update(`${orderId}|${paymentId}`).digest();
      let supplied;
      try { supplied = Buffer.from(signature, 'hex'); } catch { supplied = Buffer.alloc(0); }
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
        return send(response, 400, { error: 'We could not verify this payment. Please contact support before trying again.' });
      }

      const [payment, razorpayOrder] = await Promise.all([
        razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`),
        razorpayRequest(`/orders/${encodeURIComponent(orderId)}`),
      ]);
      if (payment.order_id !== orderId || payment.status !== 'captured' || razorpayOrder.status !== 'paid' ||
          payment.amount !== razorpayOrder.amount || payment.currency !== 'INR' ||
          razorpayOrder.notes?.store_order_id !== body.internalOrderId || !isValidCustomer(body.customer)) {
        return send(response, 400, { error: 'Payment is not captured for this order. Check your payment status before retrying.' });
      }

      const items = calculateOrder(body.items);
      if (items.total * 100 !== razorpayOrder.amount) {
        return send(response, 400, { error: 'The paid amount does not match your bag total. Please contact support.' });
      }
      const savedOrder = {
        id: body.internalOrderId,
        items: items.items,
        subtotal: items.subtotal,
        shipping: items.shipping,
        total: items.total,
        customer: body.customer,
        paymentMethod: 'Online payment',
        paymentId,
        paymentStatus: 'captured',
        createdAt: new Date().toISOString(),
      };
      const ordersPath = path.join(root, 'server', 'orders.jsonl');
      try {
        const previous = await readFile(ordersPath, 'utf8');
        const alreadySaved = previous.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line))
          .find((order) => order.paymentId === paymentId);
        if (alreadySaved) return send(response, 200, { order: alreadySaved });
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await appendFile(ordersPath, `${JSON.stringify(savedOrder)}\n`, { encoding: 'utf8', mode: 0o600 });
      return send(response, 200, { order: savedOrder });
    }

    if (url.pathname.startsWith('/api/')) return send(response, 404, { error: 'API endpoint not found.' });
    return send(response, 404, { error: 'Not found.' });
  } catch (error) {
    if (error.status) return send(response, error.status, { error: error.message });
    console.error('Payment API request failed:', error.message);
    return send(response, 500, { error: 'Something went wrong while handling payment. Please try again.' });
  }
});

app.listen(port, () => console.log(`Payment API listening on http://localhost:${port}`));
