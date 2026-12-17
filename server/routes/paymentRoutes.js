const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { paymentCreateSchema, refundSchema } = require('../validators/schemas');

router.use(protect);

router.get('/', paymentController.getPayments);
router.post('/', authorize('staff'), validate(paymentCreateSchema), paymentController.recordPayment);
router.get('/:id', paymentController.getPaymentById);
router.post('/:id/refund', authorize('staff'), validate(refundSchema), paymentController.refundPayment);

module.exports = router;
