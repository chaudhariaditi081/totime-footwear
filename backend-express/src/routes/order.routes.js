const express = require('express');
const { authenticateToken, requireCustomer } = require('../middleware/auth.middleware');
const { createOrder, getOrderHistory, getCustomerOrder } = require('../controllers/order.controller');

const router = express.Router();
router.use(authenticateToken, requireCustomer);

router.post('/', createOrder);
router.get('/', getOrderHistory);
router.get('/:id', getCustomerOrder);

module.exports = router;
