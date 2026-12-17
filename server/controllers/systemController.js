const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Appointment = require('../models/Appointment');
const ServiceRecord = require('../models/ServiceRecord');
const SparePart = require('../models/SparePart');
const MaintenanceReminder = require('../models/MaintenanceReminder');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');

// GET /api/notifications
const getNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly = '', limit = 25 } = req.query;
  const filter = { userId: req.user._id };
  if (unreadOnly === 'true') filter.isRead = false;

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ createdAt: -1 })
      .limit(Math.min(50, parseInt(limit, 10) || 25)),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ]);

  res.json({
    success: true,
    data: notifications,
    unreadCount,
  });
});

// PATCH /api/notifications/:id/read
const markNotificationRead = asyncHandler(async (req, res) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  );
  if (!notif) {
    throw new ApiError(404, 'Notification not found.');
  }

  res.json({
    success: true,
    data: notif,
  });
});

// PATCH /api/notifications/read-all
const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.json({
    success: true,
    message: 'All notifications marked as read.',
  });
});

// GET /api/audit-logs (Staff only)
const getAuditLogs = asyncHandler(async (req, res) => {
  const { search = '', entityType = '', action = '', page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const filter = {};
  if (entityType) filter.entityType = entityType;
  if (action) filter.action = new RegExp(escapeRegex(action), 'i');
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ description: rx }, { userName: rx }, { action: rx }, { entityType: rx }];
  }

  const [total, logs] = await Promise.all([
    AuditLog.countDocuments(filter),
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: logs,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// GET /api/search?q=... (Role-scoped global search)
const globalSearch = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q || q.length < 2) {
    return res.json({
      success: true,
      data: { customers: [], vehicles: [], appointments: [], serviceRecords: [], spareParts: [] },
    });
  }

  const rx = new RegExp(escapeRegex(q), 'i');
  const isStaff = req.user.role === 'staff';
  const ownerFilter = isStaff ? {} : { customerId: req.user._id };

  const [customers, vehicles, appointments, serviceRecords, spareParts] = await Promise.all([
    isStaff
      ? User.find({ role: 'customer', $or: [{ name: rx }, { email: rx }, { phone: rx }] })
          .select('name email phone city')
          .limit(5)
      : Promise.resolve([]),
    Vehicle.find({
      ...ownerFilter,
      $or: [{ registrationNumber: rx }, { make: rx }, { model: rx }],
    })
      .select('registrationNumber make model currentOdometer')
      .limit(5),
    Appointment.find({
      ...ownerFilter,
      $or: [{ appointmentNumber: rx }, { serviceCategory: rx }, { complaintDescription: rx }],
    })
      .populate('vehicleId', 'registrationNumber')
      .select('appointmentNumber status preferredDate serviceCategory')
      .limit(5),
    ServiceRecord.find({
      ...ownerFilter,
      $or: [{ jobCardNumber: rx }, { 'invoice.invoiceNumber': rx }, { complaintDescription: rx }],
    })
      .populate('vehicleId', 'registrationNumber make model')
      .select('jobCardNumber serviceStatus invoice.invoiceNumber invoice.grandTotal')
      .limit(5),
    isStaff
      ? SparePart.find({ $or: [{ partName: rx }, { partCode: rx }, { manufacturer: rx }] })
          .select('partName partCode availableQuantity sellingPrice')
          .limit(5)
      : Promise.resolve([]),
  ]);

  res.json({
    success: true,
    data: { customers, vehicles, appointments, serviceRecords, spareParts },
  });
});

// GET /api/customer/dashboard (Customer overview summary)
const getCustomerDashboard = asyncHandler(async (req, res) => {
  const customerId = req.user._id;

  const [
    vehicles,
    upcomingAppointments,
    activeServices,
    completedServices,
    pendingInvoices,
    maintenanceAlerts,
  ] = await Promise.all([
    Vehicle.find({ customerId }).sort({ createdAt: -1 }),
    Appointment.find({
      customerId,
      status: { $in: ['Pending', 'Approved', 'Checked In'] },
    })
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ preferredDate: 1 })
      .limit(5),
    ServiceRecord.find({
      customerId,
      serviceStatus: { $nin: ['Completed', 'Delivered'] },
    })
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ checkInDate: -1 }),
    ServiceRecord.countDocuments({
      customerId,
      serviceStatus: { $in: ['Completed', 'Delivered'] },
    }),
    ServiceRecord.find({
      customerId,
      'invoice.isGenerated': true,
      'invoice.paymentStatus': { $in: ['Unpaid', 'Partial'] },
    }).select('jobCardNumber invoice vehicleId'),
    MaintenanceReminder.find({ customerId, status: 'Active' })
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ createdAt: -1 }),
  ]);

  const pendingPaymentsTotal = pendingInvoices.reduce(
    (sum, r) => sum + (r.invoice?.balanceAmount || 0),
    0
  );

  res.json({
    success: true,
    data: {
      counts: {
        vehicles: vehicles.length,
        upcomingAppointments: upcomingAppointments.length,
        activeServices: activeServices.length,
        completedServices,
        pendingPaymentsAmount: Math.round(pendingPaymentsTotal * 100) / 100,
        pendingInvoicesCount: pendingInvoices.length,
        maintenanceAlerts: maintenanceAlerts.length,
      },
      vehicles,
      upcomingAppointments,
      activeServices,
      maintenanceAlerts,
    },
  });
});

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getAuditLogs,
  globalSearch,
  getCustomerDashboard,
};
