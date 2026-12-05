const express = require('express');
const { authenticateToken, requireCustomer } = require('../middleware/auth.middleware');
const { createOrder, verifyPayment } = require('../controllers/razorpay-payment.controller');

const router = express.Router();
router.use(authenticateToken, requireCustomer);
router.post('/create-order', createOrder);
router.post('/verify', verifyPayment);

module.exports = router;
