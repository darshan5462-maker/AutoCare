const dayjs = require('dayjs');
const MaintenanceReminder = require('../models/MaintenanceReminder');
const Vehicle = require('../models/Vehicle');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../services/auditService');
const { syncMaintenanceReminders } = require('../services/maintenanceService');

// GET /api/maintenance
const getMaintenanceReminders = asyncHandler(async (req, res) => {
  const { status = 'Active', reminderType = '', page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const filter = {};
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  }
  if (status) filter.status = status;
  if (reminderType) filter.reminderType = reminderType;

  const [total, reminders] = await Promise.all([
    MaintenanceReminder.countDocuments(filter),
    MaintenanceReminder.find(filter)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'registrationNumber make model currentOdometer nextServiceDueDate nextServiceDueOdometer insuranceExpiryDate')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: reminders,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// GET /api/maintenance/upcoming
const getUpcomingMaintenance = asyncHandler(async (req, res) => {
  await syncMaintenanceReminders();

  const filter = {
    status: 'Active',
    reminderType: { $in: ['Due by Date', 'Due by Odometer', 'Insurance Expiry'] },
  };
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  }

  const reminders = await MaintenanceReminder.find(filter)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model currentOdometer nextServiceDueDate nextServiceDueOdometer insuranceExpiryDate')
    .sort({ dueDate: 1, createdAt: -1 });

  // Also run live MongoDB $or + $lte + $expr query for upcoming vehicles
  const now = new Date();
  const fifteenDaysOut = dayjs(now).add(15, 'day').endOf('day').toDate();
  const vehicleFilter = {
    $or: [
      { nextServiceDueDate: { $gte: now, $lte: fifteenDaysOut } },
      {
        $expr: {
          $and: [
            { $gt: ['$nextServiceDueOdometer', '$currentOdometer'] },
            { $lte: [{ $subtract: ['$nextServiceDueOdometer', '$currentOdometer'] }, 500] },
          ],
        },
      },
    ],
  };
  if (req.user.role === 'customer') {
    vehicleFilter.customerId = req.user._id;
  }
  const vehicles = await Vehicle.find(vehicleFilter).populate('customerId', 'name phone');

  res.json({
    success: true,
    data: reminders,
    vehicles,
  });
});

// GET /api/maintenance/overdue
const getOverdueMaintenance = asyncHandler(async (req, res) => {
  await syncMaintenanceReminders();

  const filter = {
    status: 'Active',
    reminderType: { $in: ['Overdue by Date', 'Overdue by Odometer'] },
  };
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  }

  const reminders = await MaintenanceReminder.find(filter)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model currentOdometer nextServiceDueDate nextServiceDueOdometer')
    .sort({ dueDate: 1, createdAt: -1 });

  res.json({
    success: true,
    data: reminders,
  });
});

// POST /api/maintenance/scan
const triggerMaintenanceScan = asyncHandler(async (req, res) => {
  const reminders = await syncMaintenanceReminders();
  res.json({
    success: true,
    message: `Maintenance scan completed. ${reminders.length} active alert(s) verified.`,
    count: reminders.length,
    data: reminders,
  });
});

// PATCH /api/maintenance/:id/complete
const completeMaintenanceReminder = asyncHandler(async (req, res) => {
  const reminder = await MaintenanceReminder.findById(req.params.id);
  if (!reminder) {
    throw new ApiError(404, 'Maintenance reminder not found.');
  }

  if (req.user.role === 'customer' && String(reminder.customerId) !== String(req.user._id)) {
    throw new ApiError(403, 'Access denied.');
  }

  reminder.status = 'Completed';
  reminder.completedAt = new Date();
  await reminder.save();

  await logAudit({
    user: req.user,
    action: 'MAINTENANCE_REMINDER_COMPLETED',
    entityType: 'MaintenanceReminder',
    entityId: reminder._id,
    description: `Marked ${reminder.reminderType} reminder completed.`,
  });

  res.json({
    success: true,
    data: reminder,
  });
});

module.exports = {
  getMaintenanceReminders,
  getUpcomingMaintenance,
  getOverdueMaintenance,
  triggerMaintenanceScan,
  completeMaintenanceReminder,
};
