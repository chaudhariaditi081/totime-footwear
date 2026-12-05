const express = require('express');
const { register, login, me } = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { loginRateLimit } = require('../middleware/auth-rate-limit.middleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', loginRateLimit, login);
router.get('/me', authenticateToken, me);

module.exports = router;
