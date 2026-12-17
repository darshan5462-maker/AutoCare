const express = require('express');
const router = express.Router();
const maintenanceController = require('../controllers/maintenanceController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', maintenanceController.getMaintenanceReminders);
router.get('/upcoming', maintenanceController.getUpcomingMaintenance);
router.get('/overdue', maintenanceController.getOverdueMaintenance);
router.post('/scan', authorize('staff'), maintenanceController.triggerMaintenanceScan);
router.patch('/:id/complete', maintenanceController.completeMaintenanceReminder);

module.exports = router;
