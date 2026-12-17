const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('staff'));

router.get('/overview', reportController.getOverview);
router.get('/monthly-revenue', reportController.getMonthlyRevenue);
router.get('/service-volume', reportController.getServiceVolume);
router.get('/top-parts', reportController.getTopParts);
router.get('/job-status', reportController.getJobStatusDistribution);
router.get('/payment-status', reportController.getPaymentStatusDistribution);
router.get('/mechanic-performance', reportController.getMechanicPerformance);
router.get('/inventory', reportController.getInventoryReport);
router.get('/nosql-demo', reportController.getNoSqlDemonstrations);

module.exports = router;
