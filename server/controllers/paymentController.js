const dayjs = require('dayjs');
const { runInTransaction } = require('../config/db');
const Payment = require('../models/Payment');
const ServiceRecord = require('../models/ServiceRecord');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { getNextSequence } = require('../utils/sequence');
const { round2 } = require('../utils/calculations');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

// GET /api/payments
const getPayments = asyncHandler(async (req, res) => {
  const {
    search = '',
    paymentMethod = '',
    paymentStatus = '',
    type = '',
    startDate = '',
    endDate = '',
    page = 1,
    limit = 15,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));

  const filter = {};
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  }

  if (paymentMethod) filter.paymentMethod = paymentMethod;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (type) filter.type = type;

  if (startDate || endDate) {
    filter.paymentDate = {};
    if (startDate) filter.paymentDate.$gte = dayjs(startDate).startOf('day').toDate();
    if (endDate) filter.paymentDate.$lte = dayjs(endDate).endOf('day').toDate();
  }

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const matchingCustomers = await User.find({ $or: [{ name: rx }, { phone: rx }] }).select('_id');
    filter.$or = [
      { paymentId: rx },
      { invoiceNumber: rx },
      { transactionReference: rx },
      { customerId: { $in: matchingCustomers.map((c) => c._id) } },
    ];
  }

  const [total, payments] = await Promise.all([
    Payment.countDocuments(filter),
    Payment.find(filter)
      .populate('customerId', 'name email phone')
      .populate({
        path: 'serviceRecordId',
        select: 'jobCardNumber vehicleId invoice',
        populate: { path: 'vehicleId', select: 'registrationNumber make model' },
      })
      .populate('recordedBy', 'name role')
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: payments,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// GET /api/payments/:id
const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id)
    .populate('customerId', 'name email phone address city state pinCode')
    .populate({
      path: 'serviceRecordId',
      select: 'jobCardNumber vehicleId invoice serviceCategory checkInDate',
      populate: { path: 'vehicleId', select: 'registrationNumber make model' },
    })
    .populate('recordedBy', 'name designation');

  if (!payment) {
    throw new ApiError(404, 'Payment record not found.');
  }

  if (
    req.user.role === 'customer' &&
    String(payment.customerId._id) !== String(req.user._id)
  ) {
    throw new ApiError(403, 'Access denied.');
  }

  res.json({
    success: true,
    data: payment,
  });
});

// POST /api/payments
const recordPayment = asyncHandler(async (req, res) => {
  const { serviceRecordId, amount, paymentMethod, transactionReference, paymentDate, notes } = req.body;
  const payAmount = round2(amount);

  const result = await runInTransaction(async (session) => {
    const sr = await ServiceRecord.findById(serviceRecordId)
      .populate('vehicleId', 'registrationNumber make model')
      .session(session || null);

    if (!sr) {
      throw new ApiError(404, 'Service record not found.');
    }
    if (!sr.invoice || !sr.invoice.isGenerated) {
      throw new ApiError(400, 'Please generate an invoice before recording payments.');
    }

    const currentBalance = round2(sr.invoice.grandTotal - sr.invoice.amountPaid);
    if (currentBalance <= 0) {
      throw new ApiError(400, 'This invoice is already fully paid.');
    }
    if (payAmount > currentBalance) {
      throw new ApiError(
        400,
        `Payment amount (Rs. ${payAmount}) exceeds outstanding balance (Rs. ${currentBalance}).`
      );
    }

    const cleanRef = transactionReference ? transactionReference.trim() : null;
    if (cleanRef) {
      const existingRef = await Payment.findOne({
        transactionReference: cleanRef,
        type: 'Payment',
      }).session(session || null);
      if (existingRef) {
        throw new ApiError(409, `Duplicate transaction reference '${cleanRef}' already recorded.`);
      }
    }

    const paymentId = await getNextSequence('PAY', session);

    const paymentDoc = {
      paymentId,
      invoiceNumber: sr.invoice.invoiceNumber,
      serviceRecordId: sr._id,
      customerId: sr.customerId,
      amount: payAmount,
      paymentMethod,
      transactionReference: cleanRef,
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: notes || '',
      recordedBy: req.user._id,
    };

    const [payment] = session
      ? await Payment.create([paymentDoc], { session })
      : [await Payment.create(paymentDoc)];

    const newAmountPaid = round2(sr.invoice.amountPaid + payAmount);
    const newBalance = round2(Math.max(0, sr.invoice.grandTotal - newAmountPaid));
    const newStatus = newBalance === 0 ? 'Paid' : 'Partial';

    sr.invoice.amountPaid = newAmountPaid;
    sr.invoice.balanceAmount = newBalance;
    sr.invoice.paymentStatus = newStatus;
    await sr.save({ session });

    await createNotification(
      {
        userId: sr.customerId,
        vehicleId: sr.vehicleId?._id,
        type: 'Payment Confirmation',
        title: `Payment ${paymentId} Confirmed`,
        message: `Received Rs. ${payAmount.toLocaleString('en-IN')} via ${paymentMethod} for ${sr.invoice.invoiceNumber}. Remaining balance: Rs. ${newBalance.toLocaleString('en-IN')}.`,
        link: '/customer/invoices',
      },
      session
    );

    await logAudit(
      {
        user: req.user,
        action: 'PAYMENT_RECORDED',
        entityType: 'Payment',
        entityId: payment._id,
        description: `Recorded ${paymentMethod} payment ${paymentId} of Rs. ${payAmount} for ${sr.invoice.invoiceNumber} (${newStatus}).`,
      },
      session
    );

    return { payment, serviceRecord: sr };
  });

  const populated = await Payment.findById(result.payment._id)
    .populate('customerId', 'name email phone')
    .populate('serviceRecordId', 'jobCardNumber invoice')
    .populate('recordedBy', 'name');

  res.status(201).json({
    success: true,
    data: populated,
    invoice: result.serviceRecord.invoice,
  });
});

// POST /api/payments/:id/refund
const refundPayment = asyncHandler(async (req, res) => {
  const { reason, amount } = req.body;

  const result = await runInTransaction(async (session) => {
    const original = await Payment.findById(req.params.id).session(session || null);
    if (!original) {
      throw new ApiError(404, 'Original payment record not found.');
    }
    if (original.type !== 'Payment' || original.paymentStatus === 'Refunded') {
      throw new ApiError(400, 'This payment has already been refunded or is not refundable.');
    }

    const existingRefund = await Payment.findOne({ refundedPaymentId: original._id }).session(
      session || null
    );
    if (existingRefund) {
      throw new ApiError(409, 'A refund has already been processed for this payment.');
    }

    const refundAmount = amount !== undefined ? round2(amount) : round2(original.amount);
    if (refundAmount > original.amount) {
      throw new ApiError(
        400,
        `Refund amount (Rs. ${refundAmount}) cannot exceed original payment (Rs. ${original.amount}).`
      );
    }

    const sr = await ServiceRecord.findById(original.serviceRecordId).session(session || null);
    if (!sr || !sr.invoice) {
      throw new ApiError(404, 'Associated service record or invoice not found.');
    }
    if (refundAmount > sr.invoice.amountPaid) {
      throw new ApiError(400, 'Refund amount exceeds total amount paid on invoice.');
    }

    const refundPaymentId = await getNextSequence('PAY', session);
    const refundDoc = {
      paymentId: refundPaymentId,
      invoiceNumber: original.invoiceNumber,
      serviceRecordId: sr._id,
      customerId: original.customerId,
      amount: refundAmount,
      paymentMethod: original.paymentMethod,
      transactionReference: `REF-${original.paymentId}`,
      paymentDate: new Date(),
      paymentStatus: 'Refunded',
      type: 'Refund',
      notes: `Refund reason: ${reason}`,
      recordedBy: req.user._id,
      refundedPaymentId: original._id,
    };

    const [refundRecord] = session
      ? await Payment.create([refundDoc], { session })
      : [await Payment.create(refundDoc)];

    original.paymentStatus = 'Refunded';
    await original.save({ session });

    const newAmountPaid = round2(Math.max(0, sr.invoice.amountPaid - refundAmount));
    const newBalance = round2(Math.max(0, sr.invoice.grandTotal - newAmountPaid));
    sr.invoice.amountPaid = newAmountPaid;
    sr.invoice.balanceAmount = newBalance;
    sr.invoice.paymentStatus = newAmountPaid === 0 ? 'Refunded' : 'Partial';
    await sr.save({ session });

    await createNotification(
      {
        userId: sr.customerId,
        vehicleId: sr.vehicleId,
        type: 'Payment Confirmation',
        title: `Refund ${refundPaymentId} Processed`,
        message: `Refund of Rs. ${refundAmount.toLocaleString('en-IN')} processed for ${sr.invoice.invoiceNumber}. Reason: ${reason}`,
        link: '/customer/invoices',
      },
      session
    );

    await logAudit(
      {
        user: req.user,
        action: 'PAYMENT_REFUNDED',
        entityType: 'Payment',
        entityId: refundRecord._id,
        description: `Refunded Rs. ${refundAmount} against ${original.paymentId} (${sr.invoice.invoiceNumber}). Reason: ${reason}`,
      },
      session
    );

    return { refund: refundRecord, invoice: sr.invoice };
  });

  res.status(201).json({
    success: true,
    data: result.refund,
    invoice: result.invoice,
  });
});

module.exports = {
  getPayments,
  getPaymentById,
  recordPayment,
  refundPayment,
};
