const mongoose = require('mongoose');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Appointment = require('../models/Appointment');
const ServiceRecord = require('../models/ServiceRecord');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { logAudit } = require('../services/auditService');

// GET /api/customers
const getCustomers = asyncHandler(async (req, res) => {
  const { search = '', city = '', state = '', page = 1, limit = 10, sort = '-createdAt' } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

  const filter = { role: 'customer' };
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { city: rx }];
  }
  if (city) {
    filter.city = new RegExp(escapeRegex(city), 'i');
  }
  if (state) {
    filter.state = new RegExp(escapeRegex(state), 'i');
  }

  const sortField = sort.startsWith('-') ? sort.slice(1) : sort;
  const sortOrder = sort.startsWith('-') ? -1 : 1;
  const allowedSort = ['name', 'email', 'createdAt', 'city'];
  const sortObj = allowedSort.includes(sortField) ? { [sortField]: sortOrder } : { createdAt: -1 };

  const [total, customers] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort(sortObj)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
  ]);

  const customerIds = customers.map((c) => c._id);

  // Enrich with vehicle count and expenditure via MongoDB aggregations
  const [vehicleCounts, spendAgg] = await Promise.all([
    Vehicle.aggregate([
      { $match: { customerId: { $in: customerIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
    ServiceRecord.aggregate([
      { $match: { customerId: { $in: customerIds }, 'invoice.isGenerated': true } },
      {
        $group: {
          _id: '$customerId',
          totalBilled: { $sum: '$invoice.grandTotal' },
          totalPaid: { $sum: '$invoice.amountPaid' },
          serviceCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const vehicleMap = Object.fromEntries(vehicleCounts.map((v) => [String(v._id), v.count]));
  const spendMap = Object.fromEntries(spendAgg.map((s) => [String(s._id), s]));

  const data = customers.map((c) => {
    const idStr = String(c._id);
    const spend = spendMap[idStr] || { totalBilled: 0, totalPaid: 0, serviceCount: 0 };
    return {
      ...c,
      vehicleCount: vehicleMap[idStr] || 0,
      serviceCount: spend.serviceCount,
      totalExpenditure: spend.totalBilled,
      totalPaid: spend.totalPaid,
    };
  });

  res.json({
    success: true,
    data,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// POST /api/customers
const createCustomer = asyncHandler(async (req, res) => {
  const { name, email, phone, password, address, city, state, pinCode } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'A customer with this email address already exists.');
  }

  const passwordHash = await User.hashPassword(password || 'Customer@123');
  const customer = await User.create({
    name,
    email: email.toLowerCase(),
    phone,
    passwordHash,
    role: 'customer',
    address,
    city,
    state,
    pinCode,
  });

  await logAudit({
    user: req.user,
    action: 'CUSTOMER_CREATED',
    entityType: 'User',
    entityId: customer._id,
    description: `Created customer account for ${customer.name} (${customer.email}).`,
  });

  res.status(201).json({
    success: true,
    data: customer.toJSON(),
  });
});

// GET /api/customers/:id
const getCustomerById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid customer ID.');
  }

  if (req.user.role === 'customer' && String(req.user._id) !== String(id)) {
    throw new ApiError(403, 'Access denied. You can only view your own profile.');
  }

  const customer = await User.findOne({ _id: id, role: 'customer' });
  if (!customer) {
    throw new ApiError(404, 'Customer not found.');
  }

  const [vehicles, serviceRecords, payments, expenditureAgg] = await Promise.all([
    Vehicle.find({ customerId: id }).sort({ createdAt: -1 }),
    ServiceRecord.find({ customerId: id })
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ checkInDate: -1 }),
    Payment.find({ customerId: id }).sort({ paymentDate: -1 }),
    ServiceRecord.aggregate([
      { $match: { customerId: new mongoose.Types.ObjectId(id), 'invoice.isGenerated': true } },
      {
        $group: {
          _id: '$customerId',
          totalBilled: { $sum: '$invoice.grandTotal' },
          totalPaid: { $sum: '$invoice.amountPaid' },
          outstandingBalance: { $sum: '$invoice.balanceAmount' },
          totalServices: { $sum: 1 },
        },
      },
    ]),
  ]);

  const summary = expenditureAgg[0] || {
    totalBilled: 0,
    totalPaid: 0,
    outstandingBalance: 0,
    totalServices: 0,
  };

  res.json({
    success: true,
    data: {
      customer: customer.toJSON(),
      vehicles,
      serviceRecords,
      payments,
      summary,
    },
  });
});

// PUT /api/customers/:id
const updateCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const customer = await User.findOne({ _id: id, role: 'customer' });
  if (!customer) {
    throw new ApiError(404, 'Customer not found.');
  }

  if (req.body.email && req.body.email.toLowerCase() !== customer.email) {
    const duplicate = await User.findOne({
      email: req.body.email.toLowerCase(),
      _id: { $ne: id },
    });
    if (duplicate) {
      throw new ApiError(409, 'Another user with this email already exists.');
    }
    customer.email = req.body.email.toLowerCase();
  }

  const fields = ['name', 'phone', 'address', 'city', 'state', 'pinCode'];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      customer[field] = req.body[field];
    }
  }

  if (req.body.password) {
    customer.passwordHash = await User.hashPassword(req.body.password);
  }

  await customer.save();

  await logAudit({
    user: req.user,
    action: 'CUSTOMER_UPDATED',
    entityType: 'User',
    entityId: customer._id,
    description: `Updated customer details for ${customer.name}.`,
  });

  res.json({
    success: true,
    data: customer.toJSON(),
  });
});

// DELETE /api/customers/:id
const deleteCustomer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const customer = await User.findOne({ _id: id, role: 'customer' });
  if (!customer) {
    throw new ApiError(404, 'Customer not found.');
  }

  const [vehicleCount, appointmentCount, serviceCount, paymentCount] = await Promise.all([
    Vehicle.countDocuments({ customerId: id }),
    Appointment.countDocuments({ customerId: id }),
    ServiceRecord.countDocuments({ customerId: id }),
    Payment.countDocuments({ customerId: id }),
  ]);

  if (vehicleCount > 0 || appointmentCount > 0 || serviceCount > 0 || paymentCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete customer with existing dependencies (${vehicleCount} vehicles, ${appointmentCount} appointments, ${serviceCount} service records).`
    );
  }

  await customer.deleteOne();

  await logAudit({
    user: req.user,
    action: 'CUSTOMER_DELETED',
    entityType: 'User',
    entityId: id,
    description: `Deleted customer ${customer.name} (${customer.email}).`,
  });

  res.json({
    success: true,
    message: 'Customer deleted successfully.',
  });
});

module.exports = {
  getCustomers,
  createCustomer,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};
