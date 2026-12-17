const dayjs = require('dayjs');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const ServiceRecord = require('../models/ServiceRecord');
const MaintenanceReminder = require('../models/MaintenanceReminder');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { logAudit } = require('../services/auditService');
const { syncMaintenanceReminders } = require('../services/maintenanceService');

// GET /api/vehicles
const getVehicles = asyncHandler(async (req, res) => {
  const {
    search = '',
    make = '',
    fuelType = '',
    vehicleType = '',
    year = '',
    customerId = '',
    page = 1,
    limit = 10,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

  const filter = {};
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  } else if (customerId) {
    filter.customerId = customerId;
  }

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ registrationNumber: rx }, { make: rx }, { model: rx }, { vinNumber: rx }];
  }
  if (make) {
    filter.make = new RegExp(escapeRegex(make), 'i');
  }
  if (fuelType) {
    filter.fuelType = fuelType;
  }
  if (vehicleType) {
    filter.vehicleType = vehicleType;
  }
  if (year) {
    const parsedYear = parseInt(year, 10);
    if (!Number.isNaN(parsedYear)) {
      filter.manufacturingYear = parsedYear;
    }
  }

  const [total, vehicles] = await Promise.all([
    Vehicle.countDocuments(filter),
    Vehicle.find(filter)
      .populate('customerId', 'name email phone city')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: vehicles,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// POST /api/vehicles
const createVehicle = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  if (req.user.role === 'customer') {
    payload.customerId = req.user._id;
  } else if (!payload.customerId) {
    throw new ApiError(400, 'Customer ID is required.');
  } else {
    const customerExists = await User.findOne({ _id: payload.customerId, role: 'customer' });
    if (!customerExists) {
      throw new ApiError(404, 'Specified customer not found.');
    }
  }

  const regNumber = payload.registrationNumber.toUpperCase().replace(/\s+/g, '');
  const existing = await Vehicle.findOne({ registrationNumber: regNumber });
  if (existing) {
    throw new ApiError(409, `Vehicle with registration number ${regNumber} is already registered.`);
  }

  if (req.file) {
    payload.vehicleImage = `/uploads/vehicles/${req.file.filename}`;
  }

  const currentOdo = Number(payload.currentOdometer || 0);
  const nextDueDate = payload.nextServiceDueDate
    ? new Date(payload.nextServiceDueDate)
    : dayjs().add(6, 'month').toDate();
  const nextDueOdo =
    payload.nextServiceDueOdometer !== undefined
      ? Number(payload.nextServiceDueOdometer)
      : currentOdo + 10000;

  const vehicle = await Vehicle.create({
    ...payload,
    registrationNumber: regNumber,
    currentOdometer: currentOdo,
    lastServiceDate: payload.lastServiceDate ? new Date(payload.lastServiceDate) : null,
    nextServiceDueDate: nextDueDate,
    nextServiceDueOdometer: nextDueOdo,
    insuranceExpiryDate: payload.insuranceExpiryDate ? new Date(payload.insuranceExpiryDate) : null,
  });

  await syncMaintenanceReminders({ vehicleId: vehicle._id });

  await logAudit({
    user: req.user,
    action: 'VEHICLE_REGISTERED',
    entityType: 'Vehicle',
    entityId: vehicle._id,
    description: `Registered vehicle ${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber}).`,
  });

  const populated = await Vehicle.findById(vehicle._id).populate('customerId', 'name email phone');

  res.status(201).json({
    success: true,
    data: populated,
  });
});

// GET /api/vehicles/:id
const getVehicleById = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id).populate(
    'customerId',
    'name email phone address city state'
  );
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found.');
  }

  if (req.user.role === 'customer' && String(vehicle.customerId._id) !== String(req.user._id)) {
    throw new ApiError(403, 'Access denied. You do not own this vehicle.');
  }

  const [serviceHistory, reminders, appointments] = await Promise.all([
    ServiceRecord.find({ vehicleId: vehicle._id }).sort({ checkInDate: -1 }),
    MaintenanceReminder.find({ vehicleId: vehicle._id, status: 'Active' }).sort({ createdAt: -1 }),
    Appointment.find({ vehicleId: vehicle._id }).sort({ preferredDate: -1 }),
  ]);

  res.json({
    success: true,
    data: {
      vehicle,
      serviceHistory,
      reminders,
      appointments,
    },
  });
});

// PUT /api/vehicles/:id
const updateVehicle = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found.');
  }

  if (req.user.role === 'customer' && String(vehicle.customerId) !== String(req.user._id)) {
    throw new ApiError(403, 'Access denied. You do not own this vehicle.');
  }

  if (req.body.registrationNumber) {
    const normalizedReg = req.body.registrationNumber.toUpperCase().replace(/\s+/g, '');
    if (normalizedReg !== vehicle.registrationNumber) {
      const duplicate = await Vehicle.findOne({
        registrationNumber: normalizedReg,
        _id: { $ne: vehicle._id },
      });
      if (duplicate) {
        throw new ApiError(409, `Registration number ${normalizedReg} is already in use.`);
      }
      vehicle.registrationNumber = normalizedReg;
    }
  }

  if (req.body.currentOdometer !== undefined) {
    const newOdo = Number(req.body.currentOdometer);
    if (newOdo < vehicle.currentOdometer) {
      throw new ApiError(
        400,
        `Odometer reading cannot decrease (current: ${vehicle.currentOdometer} km, submitted: ${newOdo} km).`
      );
    }
    vehicle.currentOdometer = newOdo;
  }

  const simpleFields = [
    'make',
    'model',
    'manufacturingYear',
    'vehicleType',
    'fuelType',
    'colour',
    'vinNumber',
    'engineNumber',
    'nextServiceDueOdometer',
  ];
  for (const field of simpleFields) {
    if (req.body[field] !== undefined) {
      vehicle[field] = req.body[field];
    }
  }

  if (req.user.role === 'staff' && req.body.customerId) {
    vehicle.customerId = req.body.customerId;
  }

  const dateFields = ['lastServiceDate', 'nextServiceDueDate', 'insuranceExpiryDate'];
  for (const df of dateFields) {
    if (req.body[df] !== undefined) {
      vehicle[df] = req.body[df] ? new Date(req.body[df]) : null;
    }
  }

  if (req.file) {
    vehicle.vehicleImage = `/uploads/vehicles/${req.file.filename}`;
  } else if (req.body.vehicleImage !== undefined) {
    vehicle.vehicleImage = req.body.vehicleImage;
  }

  await vehicle.save();
  await syncMaintenanceReminders({ vehicleId: vehicle._id });

  await logAudit({
    user: req.user,
    action: 'VEHICLE_UPDATED',
    entityType: 'Vehicle',
    entityId: vehicle._id,
    description: `Updated vehicle ${vehicle.registrationNumber}.`,
  });

  const populated = await Vehicle.findById(vehicle._id).populate('customerId', 'name email phone');

  res.json({
    success: true,
    data: populated,
  });
});

// PATCH /api/vehicles/:id/odometer
const updateOdometer = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found.');
  }

  if (req.user.role === 'customer' && String(vehicle.customerId) !== String(req.user._id)) {
    throw new ApiError(403, 'Access denied. You do not own this vehicle.');
  }

  const newOdometer = Number(req.body.currentOdometer);
  if (newOdometer < vehicle.currentOdometer) {
    throw new ApiError(
      400,
      `Odometer reading cannot decrease. Current reading is ${vehicle.currentOdometer} km.`
    );
  }

  const previousOdometer = vehicle.currentOdometer;
  vehicle.currentOdometer = newOdometer;
  await vehicle.save();

  // Immediately check odometer-based reminders
  const reminders = await syncMaintenanceReminders({ vehicleId: vehicle._id });

  await logAudit({
    user: req.user,
    action: 'ODOMETER_UPDATED',
    entityType: 'Vehicle',
    entityId: vehicle._id,
    description: `Updated odometer for ${vehicle.registrationNumber} from ${previousOdometer} km to ${newOdometer} km.`,
  });

  res.json({
    success: true,
    data: vehicle,
    triggeredReminders: reminders,
  });
});

// DELETE /api/vehicles/:id
const deleteVehicle = asyncHandler(async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found.');
  }

  if (req.user.role === 'customer' && String(vehicle.customerId) !== String(req.user._id)) {
    throw new ApiError(403, 'Access denied. You do not own this vehicle.');
  }

  const [appointmentCount, serviceCount] = await Promise.all([
    Appointment.countDocuments({ vehicleId: vehicle._id }),
    ServiceRecord.countDocuments({ vehicleId: vehicle._id }),
  ]);

  if (appointmentCount > 0 || serviceCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete vehicle with existing service history (${appointmentCount} appointments, ${serviceCount} service records).`
    );
  }

  await MaintenanceReminder.deleteMany({ vehicleId: vehicle._id });
  await vehicle.deleteOne();

  await logAudit({
    user: req.user,
    action: 'VEHICLE_DELETED',
    entityType: 'Vehicle',
    entityId: req.params.id,
    description: `Deleted vehicle ${vehicle.registrationNumber}.`,
  });

  res.json({
    success: true,
    message: 'Vehicle deleted successfully.',
  });
});

module.exports = {
  getVehicles,
  createVehicle,
  getVehicleById,
  updateVehicle,
  updateOdometer,
  deleteVehicle,
};
