const express = require('express');
const { authenticateToken, requireCustomer } = require('../middleware/auth.middleware');
const { listNotifications, markNotificationRead } = require('../controllers/notification.controller');

const router = express.Router();
router.use(authenticateToken, requireCustomer);
router.get('/', listNotifications);
router.put('/:id/read', markNotificationRead);

module.exports = router;
