const Razorpay = require('razorpay');

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  // This integration intentionally stays in Test Mode until the application is
  // deliberately changed and reviewed for production credentials.
  if (!keyId.startsWith('rzp_test_')) return null;
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function getWebhookSecret() {
  return process.env.RAZORPAY_WEBHOOK_SECRET || null;
}

module.exports = { getRazorpayClient, getWebhookSecret };
