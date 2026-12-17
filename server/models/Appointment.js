const mongoose = require('mongoose');

const APPOINTMENT_STATUSES = [
  'Pending',
  'Approved',
  'Rejected',
  'Checked In',
  'Converted to Job Card',
  'Cancelled',
];

const SERVICE_CATEGORIES = [
  'General Service',
  'Oil Change',
  'Brake Service',
  'Engine Diagnostics',
  'AC Repair',
  'Wheel Alignment',
  'Electrical',
  'Bodywork',
  'Battery & Tyres',
  'Other',
];

const appointmentSchema = new mongoose.Schema(
  {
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
    appointmentNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    preferredDate: {
      type: Date,
      required: [true, 'Preferred date is required'],
      index: true,
    },
    preferredTime: {
      type: String,
      required: [true, 'Preferred time slot is required'],
      trim: true,
    },
    serviceCategory: {
      type: String,
      enum: SERVICE_CATEGORIES,
      required: true,
      default: 'General Service',
    },
    currentOdometer: {
      type: Number,
      required: true,
      min: 0,
    },
    complaintDescription: {
      type: String,
      required: [true, 'Complaint or service request description is required'],
      trim: true,
    },
    additionalNotes: {
      type: String,
      trim: true,
      default: '',
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: 'Pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    convertedJobCardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceRecord',
      default: null,
    },
  },
  {
    collection: 'appointments',
    timestamps: true,
  }
);

appointmentSchema.index({ preferredDate: 1, preferredTime: 1, status: 1 });
appointmentSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
module.exports.APPOINTMENT_STATUSES = APPOINTMENT_STATUSES;
module.exports.SERVICE_CATEGORIES = SERVICE_CATEGORIES;
