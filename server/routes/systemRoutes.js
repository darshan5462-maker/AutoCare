const express = require('express');
const router = express.Router();
const systemController = require('../controllers/systemController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/notifications', systemController.getNotifications);
router.patch('/notifications/read-all', systemController.markAllNotificationsRead);
router.patch('/notifications/:id/read', systemController.markNotificationRead);
router.get('/audit-logs', authorize('staff'), systemController.getAuditLogs);
router.get('/search', systemController.globalSearch);
router.get('/customer/dashboard', authorize('customer'), systemController.getCustomerDashboard);

module.exports = router;
