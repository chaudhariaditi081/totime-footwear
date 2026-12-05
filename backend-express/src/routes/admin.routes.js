const express = require('express');
const { getAdminHealth } = require('../controllers/admin.controller');
const { listOrders, dashboardStats, getOrder, updateOrderStatus, updateInternalNote, updatePayment } = require('../controllers/admin-order.controller');
const { listCustomers, getCustomer, setCustomerStatus } = require('../controllers/admin-customer.controller');
const { getInventoryStats, listInventory, updateInventory, createInventoryVariant, listInventoryMovements } = require('../controllers/inventory.controller');
const { getAnalytics, exportReport } = require('../controllers/admin-analytics.controller');
const { getAdminSettings, updateSettings } = require('../controllers/settings.controller');

const router = express.Router();

router.get('/health', getAdminHealth);
router.get('/settings', getAdminSettings);
router.put('/settings', updateSettings);
router.get('/dashboard-stats', dashboardStats);
router.get('/analytics', getAnalytics);
router.get('/analytics/export/:report.csv', exportReport);
router.get('/orders', listOrders);
router.get('/orders/:id', getOrder);
router.put('/orders/:id/status', updateOrderStatus);
router.put('/orders/:id/note', updateInternalNote);
router.put('/orders/:id/payment', updatePayment);
router.get('/customers', listCustomers);
router.get('/customers/:id', getCustomer);
router.put('/customers/:id/status', setCustomerStatus);
router.get('/inventory/stats', getInventoryStats);
router.get('/inventory/movements', listInventoryMovements);
router.get('/inventory', listInventory);
router.post('/inventory/variants', createInventoryVariant);
router.put('/inventory/:inventoryId', updateInventory);

module.exports = router;
