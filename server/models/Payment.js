const mongoose = require('mongoose');

const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];
const PAYMENT_RECORD_STATUSES = ['Completed', 'Refunded'];

const paymentSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    serviceRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceRecord',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Amount must be greater than zero'],
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
    },
    transactionReference: {
      type: String,
      trim: true,
      default: null,
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_RECORD_STATUSES,
      default: 'Completed',
      index: true,
    },
    type: {
      type: String,
      enum: ['Payment', 'Refund'],
      default: 'Payment',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    refundedPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
  },
  {
    collection: 'payments',
    timestamps: true,
  }
);

paymentSchema.index(
  { transactionReference: 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: {
      transactionReference: { $type: 'string', $gt: '' },
    },
  }
);
paymentSchema.index({ customerId: 1, paymentDate: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;
module.exports.PAYMENT_RECORD_STATUSES = PAYMENT_RECORD_STATUSES;
