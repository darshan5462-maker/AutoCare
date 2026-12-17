const express = require('express');
const router = express.Router();
const appointmentController = require('../controllers/appointmentController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  appointmentCreateSchema,
  appointmentUpdateSchema,
  appointmentStatusSchema,
  appointmentConvertSchema,
} = require('../validators/schemas');

router.use(protect);

router.get('/', appointmentController.getAppointments);
router.post('/', validate(appointmentCreateSchema), appointmentController.createAppointment);
router.get('/:id', appointmentController.getAppointmentById);
router.put('/:id', validate(appointmentUpdateSchema), appointmentController.updateAppointment);
router.patch(
  '/:id/status',
  validate(appointmentStatusSchema),
  appointmentController.updateAppointmentStatus
);
router.post(
  '/:id/convert',
  authorize('staff'),
  validate(appointmentConvertSchema),
  appointmentController.convertToJobCard
);

module.exports = router;
