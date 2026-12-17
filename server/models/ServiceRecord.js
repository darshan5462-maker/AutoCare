const mongoose = require('mongoose');

const JOB_CARD_STATUSES = [
  'Booked',
  'Inspection',
  'In Progress',
  'Waiting for Parts',
  'Quality Check',
  'Completed',
  'Delivered',
];

const TASK_STATUSES = ['Pending', 'In Progress', 'Done'];
const PAYMENT_STATUSES = ['Unpaid', 'Partial', 'Paid', 'Refunded'];

const embeddedTaskSchema = new mongoose.Schema(
  {
    taskName: {
      type: String,
      required: [true, 'Task name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    technicianName: {
      type: String,
      trim: true,
      default: 'Unassigned',
    },
    labourCost: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    taskStatus: {
      type: String,
      enum: TASK_STATUSES,
      default: 'Pending',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    completionDate: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const embeddedPartSchema = new mongoose.Schema(
  {
    sparePartId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SparePart',
      required: true,
    },
    partName: {
      type: String,
      required: true,
      trim: true,
    },
    partCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: true }
);

const embeddedInvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      trim: true,
    },
    invoiceDate: {
      type: Date,
      default: null,
    },
    labourTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
    partsTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
    additionalCharges: {
      type: Number,
      default: 0,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    subtotal: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxableAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstRate: {
      type: Number,
      default: 18,
      min: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    grandTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    balanceAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'Unpaid',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    isGenerated: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const serviceRecordSchema = new mongoose.Schema(
  {
    jobCardNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    serviceCategory: {
      type: String,
      trim: true,
      default: 'General Service',
      index: true,
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    mechanicName: {
      type: String,
      trim: true,
      default: 'Senior Technician',
      index: true,
    },
    checkInDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    odometerAtService: {
      type: Number,
      required: true,
      min: 0,
    },
    complaintDescription: {
      type: String,
      required: [true, 'Complaint description is required'],
      trim: true,
    },
    inspectionNotes: {
      type: String,
      trim: true,
      default: '',
    },
    estimatedDeliveryDate: {
      type: Date,
      default: null,
    },
    actualDeliveryDate: {
      type: Date,
      default: null,
    },
    tasks: {
      type: [embeddedTaskSchema],
      default: [],
    },
    partsUsed: {
      type: [embeddedPartSchema],
      default: [],
    },
    invoice: {
      type: embeddedInvoiceSchema,
      default: () => ({}),
    },
    serviceStatus: {
      type: String,
      enum: JOB_CARD_STATUSES,
      default: 'Booked',
      index: true,
    },
  },
  {
    collection: 'serviceRecords',
    timestamps: true,
  }
);

serviceRecordSchema.index(
  { appointmentId: 1 },
  { unique: true, partialFilterExpression: { appointmentId: { $type: 'objectId' } } }
);
serviceRecordSchema.index(
  { 'invoice.invoiceNumber': 1 },
  { unique: true, partialFilterExpression: { 'invoice.invoiceNumber': { $type: 'string' } } }
);
serviceRecordSchema.index({ serviceStatus: 1, checkInDate: -1 });
serviceRecordSchema.index({ 'invoice.isGenerated': 1, 'invoice.paymentStatus': 1 });

module.exports = mongoose.model('ServiceRecord', serviceRecordSchema);
module.exports.JOB_CARD_STATUSES = JOB_CARD_STATUSES;
module.exports.TASK_STATUSES = TASK_STATUSES;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
