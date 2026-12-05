const express = require('express');
const { authenticateToken, requireCustomer } = require('../middleware/auth.middleware');
const { getCart, addCartItem, updateCartItem, removeCartItem, clearCart } = require('../controllers/cart.controller');

const router = express.Router();
router.use(authenticateToken, requireCustomer);

router.get('/', getCart);
router.post('/', addCartItem);
router.put('/:id', updateCartItem);
router.delete('/:id', removeCartItem);
router.delete('/', clearCart);

module.exports = router;
