const mongoose = require('mongoose');
const dayjs = require('dayjs');
const config = require('../config/env');
const ServiceRecord = require('../models/ServiceRecord');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { getNextSequence } = require('../utils/sequence');
const { calculateInvoiceTotals } = require('../utils/calculations');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const { streamInvoicePDF } = require('../services/pdfService');

async function findServiceRecordForInvoice(idOrNumber) {
  let query;
  if (mongoose.isValidObjectId(idOrNumber)) {
    query = { _id: idOrNumber };
  } else {
    query = { 'invoice.invoiceNumber': String(idOrNumber).toUpperCase() };
  }
  return ServiceRecord.findOne(query)
    .populate('customerId', 'name email phone address city state pinCode')
    .populate('vehicleId', 'registrationNumber make model manufacturingYear fuelType currentOdometer')
    .populate('assignedStaff', 'name designation');
}

// GET /api/invoices
const getInvoices = asyncHandler(async (req, res) => {
  const { search = '', paymentStatus = '', startDate = '', endDate = '', page = 1, limit = 10 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

  const filter = { 'invoice.isGenerated': true };
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  }

  if (paymentStatus) {
    filter['invoice.paymentStatus'] = paymentStatus;
  }

  if (startDate || endDate) {
    filter['invoice.invoiceDate'] = {};
    if (startDate) filter['invoice.invoiceDate'].$gte = dayjs(startDate).startOf('day').toDate();
    if (endDate) filter['invoice.invoiceDate'].$lte = dayjs(endDate).endOf('day').toDate();
  }

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const [matchingCustomers, matchingVehicles] = await Promise.all([
      User.find({ $or: [{ name: rx }, { phone: rx }, { email: rx }] }).select('_id'),
      Vehicle.find({ $or: [{ registrationNumber: rx }, { make: rx }, { model: rx }] }).select('_id'),
    ]);
    filter.$or = [
      { 'invoice.invoiceNumber': rx },
      { jobCardNumber: rx },
      { customerId: { $in: matchingCustomers.map((c) => c._id) } },
      { vehicleId: { $in: matchingVehicles.map((v) => v._id) } },
    ];
  }

  const [total, records] = await Promise.all([
    ServiceRecord.countDocuments(filter),
    ServiceRecord.find(filter)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ 'invoice.invoiceDate': -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: records,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// GET /api/invoices/:id
const getInvoiceById = asyncHandler(async (req, res) => {
  const record = await findServiceRecordForInvoice(req.params.id);
  if (!record || !record.invoice || !record.invoice.isGenerated) {
    throw new ApiError(404, 'Invoice not found.');
  }

  if (
    req.user.role === 'customer' &&
    String(record.customerId._id) !== String(req.user._id)
  ) {
    throw new ApiError(403, 'Access denied. You can only view your own invoices.');
  }

  const payments = await Payment.find({ serviceRecordId: record._id }).sort({ paymentDate: -1 });

  res.json({
    success: true,
    data: {
      serviceRecord: record,
      payments,
    },
  });
});

// POST /api/invoices
const generateInvoice = asyncHandler(async (req, res) => {
  const { serviceRecordId, additionalCharges = 0, discount = 0, gstRate, notes = '' } = req.body;

  const record = await ServiceRecord.findById(serviceRecordId).populate(
    'vehicleId',
    'registrationNumber make model'
  );
  if (!record) {
    throw new ApiError(404, 'Service record not found.');
  }

  const effectiveGst = gstRate !== undefined ? Number(gstRate) : config.gstRate;
  const amountPaid = record.invoice?.amountPaid || 0;

  const totals = calculateInvoiceTotals({
    tasks: record.tasks,
    partsUsed: record.partsUsed,
    additionalCharges,
    discount,
    gstRate: effectiveGst,
    amountPaid,
  });

  if (totals.grandTotal < amountPaid) {
    throw new ApiError(
      400,
      `Grand total (Rs. ${totals.grandTotal}) cannot be lower than already paid amount (Rs. ${amountPaid}).`
    );
  }

  const isNewInvoice = !record.invoice?.invoiceNumber;
  const invoiceNumber = record.invoice?.invoiceNumber || (await getNextSequence('INV'));

  record.invoice = {
    invoiceNumber,
    invoiceDate: record.invoice?.invoiceDate || new Date(),
    ...totals,
    notes: notes || record.invoice?.notes || '',
    isGenerated: true,
  };

  await record.save();

  if (isNewInvoice) {
    await createNotification({
      userId: record.customerId,
      vehicleId: record.vehicleId?._id,
      type: 'Service Completed',
      title: `Invoice ${invoiceNumber} Generated`,
      message: `Invoice ${invoiceNumber} (Grand Total: Rs. ${totals.grandTotal.toLocaleString('en-IN')}) for Job Card ${record.jobCardNumber} is ready.`,
      link: '/customer/invoices',
    });
  }

  await logAudit({
    user: req.user,
    action: isNewInvoice ? 'INVOICE_GENERATED' : 'INVOICE_UPDATED',
    entityType: 'ServiceRecord',
    entityId: record._id,
    description: `${isNewInvoice ? 'Generated' : 'Recalculated'} invoice ${invoiceNumber} (Grand Total: Rs. ${totals.grandTotal}).`,
  });

  const populated = await findServiceRecordForInvoice(record._id);

  res.status(isNewInvoice ? 201 : 200).json({
    success: true,
    data: populated,
  });
});

// PUT /api/invoices/:id
const updateInvoice = asyncHandler(async (req, res) => {
  const record = await findServiceRecordForInvoice(req.params.id);
  if (!record || !record.invoice || !record.invoice.isGenerated) {
    throw new ApiError(404, 'Invoice not found.');
  }

  if (record.invoice.paymentStatus === 'Paid') {
    throw new ApiError(400, 'Fully paid invoices cannot be edited.');
  }

  const additionalCharges =
    req.body.additionalCharges !== undefined
      ? req.body.additionalCharges
      : record.invoice.additionalCharges;
  const discount = req.body.discount !== undefined ? req.body.discount : record.invoice.discount;
  const gstRate = req.body.gstRate !== undefined ? req.body.gstRate : record.invoice.gstRate;

  const totals = calculateInvoiceTotals({
    tasks: record.tasks,
    partsUsed: record.partsUsed,
    additionalCharges,
    discount,
    gstRate,
    amountPaid: record.invoice.amountPaid,
  });

  if (totals.grandTotal < record.invoice.amountPaid) {
    throw new ApiError(
      400,
      `Adjusted grand total (Rs. ${totals.grandTotal}) cannot be less than amount already paid (Rs. ${record.invoice.amountPaid}).`
    );
  }

  record.invoice = {
    ...record.invoice.toObject(),
    ...totals,
    notes: req.body.notes !== undefined ? req.body.notes : record.invoice.notes,
    isGenerated: true,
  };

  await record.save();

  await logAudit({
    user: req.user,
    action: 'INVOICE_UPDATED',
    entityType: 'ServiceRecord',
    entityId: record._id,
    description: `Updated invoice ${record.invoice.invoiceNumber} (New Grand Total: Rs. ${totals.grandTotal}).`,
  });

  const populated = await findServiceRecordForInvoice(record._id);

  res.json({
    success: true,
    data: populated,
  });
});

// GET /api/invoices/:id/pdf
const downloadInvoicePdf = asyncHandler(async (req, res) => {
  const record = await findServiceRecordForInvoice(req.params.id);
  if (!record || !record.invoice || !record.invoice.isGenerated) {
    throw new ApiError(404, 'Invoice not found.');
  }

  if (
    req.user.role === 'customer' &&
    String(record.customerId._id) !== String(req.user._id)
  ) {
    throw new ApiError(403, 'Access denied. You can only download your own invoices.');
  }

  streamInvoicePDF(record, res);
});

module.exports = {
  getInvoices,
  getInvoiceById,
  generateInvoice,
  updateInvoice,
  downloadInvoicePdf,
};
