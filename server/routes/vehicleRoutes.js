const express = require('express');
const router = express.Router();
const vehicleController = require('../controllers/vehicleController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { uploadVehicleImage } = require('../middleware/upload');
const {
  vehicleCreateSchema,
  vehicleUpdateSchema,
  odometerUpdateSchema,
} = require('../validators/schemas');

router.use(protect);

router.get('/', vehicleController.getVehicles);
router.post(
  '/',
  uploadVehicleImage.single('image'),
  validate(vehicleCreateSchema),
  vehicleController.createVehicle
);
router.get('/:id', vehicleController.getVehicleById);
router.put(
  '/:id',
  uploadVehicleImage.single('image'),
  validate(vehicleUpdateSchema),
  vehicleController.updateVehicle
);
router.patch('/:id/odometer', validate(odometerUpdateSchema), vehicleController.updateOdometer);
router.delete('/:id', vehicleController.deleteVehicle);

module.exports = router;
