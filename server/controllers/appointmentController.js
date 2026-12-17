const dayjs = require('dayjs');
const config = require('../config/env');
const { runInTransaction } = require('../config/db');
const Appointment = require('../models/Appointment');
const Vehicle = require('../models/Vehicle');
const ServiceRecord = require('../models/ServiceRecord');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { getNextSequence } = require('../utils/sequence');
const { logAudit } = require('../services/auditService');
const { createNotification, notifyAllStaff } = require('../services/notificationService');

async function validateWorkshopCapacity(preferredDate, preferredTime, excludeId = null) {
  const startOfDay = dayjs(preferredDate).startOf('day').toDate();
  const endOfDay = dayjs(preferredDate).endOf('day').toDate();

  const baseFilter = {
    preferredDate: { $gte: startOfDay, $lte: endOfDay },
    status: { $nin: ['Rejected', 'Cancelled'] },
  };
  if (excludeId) {
    baseFilter._id = { $ne: excludeId };
  }

  const [slotCount, dailyCount] = await Promise.all([
    Appointment.countDocuments({ ...baseFilter, preferredTime }),
    Appointment.countDocuments(baseFilter),
  ]);

  if (slotCount >= config.workshopSlotCapacity) {
    throw new ApiError(
      409,
      `Selected time slot (${preferredTime} on ${dayjs(preferredDate).format('DD MMM YYYY')}) is at full workshop capacity (${config.workshopSlotCapacity} bays). Please choose another time.`
    );
  }
  if (dailyCount >= config.workshopDailyCapacity) {
    throw new ApiError(
      409,
      `Workshop daily capacity (${config.workshopDailyCapacity} appointments) reached for ${dayjs(preferredDate).format('DD MMM YYYY')}.`
    );
  }
}

// GET /api/appointments
const getAppointments = asyncHandler(async (req, res) => {
  const {
    search = '',
    status = '',
    date = '',
    startDate = '',
    endDate = '',
    page = 1,
    limit = 10,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

  const filter = {};
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  }

  if (status) {
    filter.status = status;
  }

  if (date) {
    filter.preferredDate = {
      $gte: dayjs(date).startOf('day').toDate(),
      $lte: dayjs(date).endOf('day').toDate(),
    };
  } else if (startDate || endDate) {
    filter.preferredDate = {};
    if (startDate) filter.preferredDate.$gte = dayjs(startDate).startOf('day').toDate();
    if (endDate) filter.preferredDate.$lte = dayjs(endDate).endOf('day').toDate();
  }

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const [matchingCustomers, matchingVehicles] = await Promise.all([
      User.find({ $or: [{ name: rx }, { email: rx }, { phone: rx }] }).select('_id'),
      Vehicle.find({ $or: [{ registrationNumber: rx }, { make: rx }, { model: rx }] }).select('_id'),
    ]);
    filter.$or = [
      { appointmentNumber: rx },
      { serviceCategory: rx },
      { complaintDescription: rx },
      { customerId: { $in: matchingCustomers.map((c) => c._id) } },
      { vehicleId: { $in: matchingVehicles.map((v) => v._id) } },
    ];
  }

  const [total, appointments] = await Promise.all([
    Appointment.countDocuments(filter),
    Appointment.find(filter)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'registrationNumber make model vehicleType currentOdometer')
      .populate('assignedStaff', 'name designation')
      .sort({ preferredDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: appointments,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// POST /api/appointments
const createAppointment = asyncHandler(async (req, res) => {
  const {
    vehicleId,
    preferredDate,
    preferredTime,
    serviceCategory,
    currentOdometer,
    complaintDescription,
    additionalNotes,
  } = req.body;

  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) {
    throw new ApiError(404, 'Selected vehicle not found.');
  }

  let customerId = req.body.customerId || vehicle.customerId;
  if (req.user.role === 'customer') {
    if (String(vehicle.customerId) !== String(req.user._id)) {
      throw new ApiError(403, 'Access denied. You can only book appointments for your own vehicles.');
    }
    customerId = req.user._id;
  }

  if (Number(currentOdometer) < vehicle.currentOdometer) {
    throw new ApiError(
      400,
      `Odometer cannot be lower than recorded reading (${vehicle.currentOdometer} km).`
    );
  }

  await validateWorkshopCapacity(preferredDate, preferredTime);

  const appointmentNumber = await getNextSequence('APT');

  const appointment = await Appointment.create({
    customerId,
    vehicleId,
    appointmentNumber,
    preferredDate: new Date(preferredDate),
    preferredTime,
    serviceCategory,
    currentOdometer: Number(currentOdometer),
    complaintDescription,
    additionalNotes,
    status: 'Pending',
  });

  if (Number(currentOdometer) > vehicle.currentOdometer) {
    vehicle.currentOdometer = Number(currentOdometer);
    await vehicle.save();
  }

  await notifyAllStaff({
    vehicleId: vehicle._id,
    type: 'General',
    title: `New Booking ${appointmentNumber}`,
    message: `${vehicle.registrationNumber} (${serviceCategory}) requested for ${dayjs(preferredDate).format('DD MMM YYYY')} at ${preferredTime}.`,
    link: '/staff/appointments',
  });

  await logAudit({
    user: req.user,
    action: 'APPOINTMENT_CREATED',
    entityType: 'Appointment',
    entityId: appointment._id,
    description: `Booked appointment ${appointmentNumber} for ${vehicle.registrationNumber}.`,
  });

  const populated = await Appointment.findById(appointment._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model');

  res.status(201).json({
    success: true,
    data: populated,
  });
});

// GET /api/appointments/:id
const getAppointmentById = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id)
    .populate('customerId', 'name email phone address city')
    .populate('vehicleId', 'registrationNumber make model manufacturingYear fuelType currentOdometer')
    .populate('assignedStaff', 'name designation phone')
    .populate('convertedJobCardId', 'jobCardNumber serviceStatus');

  if (!appointment) {
    throw new ApiError(404, 'Appointment not found.');
  }

  if (
    req.user.role === 'customer' &&
    String(appointment.customerId._id) !== String(req.user._id)
  ) {
    throw new ApiError(403, 'Access denied.');
  }

  res.json({
    success: true,
    data: appointment,
  });
});

// PUT /api/appointments/:id (reschedule / edit)
const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found.');
  }

  if (req.user.role === 'customer') {
    if (String(appointment.customerId) !== String(req.user._id)) {
      throw new ApiError(403, 'Access denied.');
    }
    if (!['Pending', 'Approved'].includes(appointment.status)) {
      throw new ApiError(
        400,
        `Cannot modify appointment while status is '${appointment.status}'.`
      );
    }
    if (req.body.status && req.body.status !== 'Cancelled') {
      throw new ApiError(403, 'Customers can only cancel an eligible appointment.');
    }
  }

  const nextDate = req.body.preferredDate ? new Date(req.body.preferredDate) : appointment.preferredDate;
  const nextTime = req.body.preferredTime || appointment.preferredTime;

  if (req.body.preferredDate || req.body.preferredTime) {
    await validateWorkshopCapacity(nextDate, nextTime, appointment._id);
    appointment.preferredDate = nextDate;
    appointment.preferredTime = nextTime;
  }

  const editable = ['serviceCategory', 'currentOdometer', 'complaintDescription', 'additionalNotes'];
  for (const field of editable) {
    if (req.body[field] !== undefined) {
      appointment[field] = req.body[field];
    }
  }

  if (req.user.role === 'staff') {
    if (req.body.assignedStaff !== undefined) {
      appointment.assignedStaff = req.body.assignedStaff;
    }
    if (req.body.status !== undefined) {
      if (appointment.status === 'Converted to Job Card') {
        throw new ApiError(400, 'Converted appointments cannot change status directly.');
      }
      appointment.status = req.body.status;
    }
  } else if (req.body.status === 'Cancelled') {
    appointment.status = 'Cancelled';
  }

  await appointment.save();

  await logAudit({
    user: req.user,
    action: 'APPOINTMENT_UPDATED',
    entityType: 'Appointment',
    entityId: appointment._id,
    description: `Updated appointment ${appointment.appointmentNumber}.`,
  });

  const populated = await Appointment.findById(appointment._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

// PATCH /api/appointments/:id/status
const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const { status, assignedStaff, rejectionReason } = req.body;
  const appointment = await Appointment.findById(req.params.id).populate(
    'vehicleId',
    'registrationNumber make model'
  );
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found.');
  }

  if (req.user.role === 'customer') {
    if (String(appointment.customerId) !== String(req.user._id)) {
      throw new ApiError(403, 'Access denied.');
    }
    if (status !== 'Cancelled') {
      throw new ApiError(403, 'Customers can only cancel appointments.');
    }
    if (!['Pending', 'Approved'].includes(appointment.status)) {
      throw new ApiError(400, `Cannot cancel an appointment in '${appointment.status}' state.`);
    }
  } else {
    if (appointment.status === 'Converted to Job Card') {
      throw new ApiError(400, 'This appointment has already been converted into a job card.');
    }
    if (status === 'Converted to Job Card') {
      throw new ApiError(400, 'Use the convert endpoint to create a job card from an appointment.');
    }
  }

  appointment.status = status;
  if (req.user.role === 'staff' && assignedStaff !== undefined) {
    appointment.assignedStaff = assignedStaff;
  }
  if (status === 'Rejected' && rejectionReason) {
    appointment.rejectionReason = rejectionReason;
  }

  await appointment.save();

  if (status === 'Approved') {
    await createNotification({
      userId: appointment.customerId,
      vehicleId: appointment.vehicleId?._id,
      type: 'Appointment Approved',
      title: `Appointment ${appointment.appointmentNumber} Approved`,
      message: `Your service booking for ${appointment.vehicleId?.registrationNumber || 'your vehicle'} on ${dayjs(appointment.preferredDate).format('DD MMM YYYY')} (${appointment.preferredTime}) is approved.`,
      link: '/customer/appointments',
    });
  } else if (status === 'Rejected') {
    await createNotification({
      userId: appointment.customerId,
      vehicleId: appointment.vehicleId?._id,
      type: 'Appointment Rejected',
      title: `Appointment ${appointment.appointmentNumber} Declined`,
      message: rejectionReason || 'Your requested slot could not be accommodated. Please reschedule.',
      link: '/customer/appointments',
    });
  }

  await logAudit({
    user: req.user,
    action: `APPOINTMENT_${status.toUpperCase().replace(/\s+/g, '_')}`,
    entityType: 'Appointment',
    entityId: appointment._id,
    description: `Changed appointment ${appointment.appointmentNumber} status to ${status}.`,
  });

  const populated = await Appointment.findById(appointment._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

// POST /api/appointments/:id/convert
const convertToJobCard = asyncHandler(async (req, res) => {
  const { mechanicName, assignedStaff, estimatedDeliveryDate, inspectionNotes } = req.body;

  const result = await runInTransaction(async (session) => {
    // Atomic check & claim prevents concurrent duplicate conversions
    const appointment = await Appointment.findOneAndUpdate(
      {
        _id: req.params.id,
        status: { $in: ['Approved', 'Checked In'] },
        convertedJobCardId: null,
      },
      {
        $set: {
          status: 'Converted to Job Card',
        },
      },
      { new: true, session: session || undefined }
    );

    if (!appointment) {
      const existing = await Appointment.findById(req.params.id).session(session || null);
      if (!existing) {
        throw new ApiError(404, 'Appointment not found.');
      }
      if (existing.convertedJobCardId || existing.status === 'Converted to Job Card') {
        throw new ApiError(409, 'Appointment has already been converted into a job card.');
      }
      throw new ApiError(
        400,
        `Only 'Approved' or 'Checked In' appointments can be converted (current status: '${existing.status}').`
      );
    }

    const jobCardNumber = await getNextSequence('JC', session);

    const srDoc = {
      jobCardNumber,
      appointmentId: appointment._id,
      customerId: appointment.customerId,
      vehicleId: appointment.vehicleId,
      serviceCategory: appointment.serviceCategory,
      assignedStaff: assignedStaff || appointment.assignedStaff || req.user._id,
      mechanicName: mechanicName || 'Senior Technician',
      checkInDate: new Date(),
      odometerAtService: appointment.currentOdometer,
      complaintDescription: appointment.complaintDescription,
      inspectionNotes: inspectionNotes || appointment.additionalNotes || '',
      estimatedDeliveryDate: estimatedDeliveryDate
        ? new Date(estimatedDeliveryDate)
        : dayjs().add(1, 'day').toDate(),
      serviceStatus: 'Booked',
    };

    const [serviceRecord] = session
      ? await ServiceRecord.create([srDoc], { session })
      : [await ServiceRecord.create(srDoc)];

    appointment.convertedJobCardId = serviceRecord._id;
    if (assignedStaff) {
      appointment.assignedStaff = assignedStaff;
    }
    await appointment.save({ session });

    await createNotification(
      {
        userId: appointment.customerId,
        vehicleId: appointment.vehicleId,
        type: 'Service Status Updated',
        title: `Job Card ${jobCardNumber} Created`,
        message: `Your appointment ${appointment.appointmentNumber} has been checked in as Job Card ${jobCardNumber}.`,
        link: '/customer/services',
      },
      session
    );

    await logAudit(
      {
        user: req.user,
        action: 'APPOINTMENT_CONVERTED_TO_JOB_CARD',
        entityType: 'ServiceRecord',
        entityId: serviceRecord._id,
        description: `Converted ${appointment.appointmentNumber} to Job Card ${jobCardNumber}.`,
      },
      session
    );

    return { appointment, serviceRecord };
  });

  const populated = await ServiceRecord.findById(result.serviceRecord._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.status(201).json({
    success: true,
    data: populated,
  });
});

module.exports = {
  getAppointments,
  createAppointment,
  getAppointmentById,
  updateAppointment,
  updateAppointmentStatus,
  convertToJobCard,
};
