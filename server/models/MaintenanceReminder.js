const mongoose = require('mongoose');

const REMINDER_TYPES = [
  'Due by Date',
  'Due by Odometer',
  'Overdue by Date',
  'Overdue by Odometer',
  'Insurance Expiry',
];

const maintenanceReminderSchema = new mongoose.Schema(
  {
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reminderType: {
      type: String,
      enum: REMINDER_TYPES,
      required: true,
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    dueOdometer: {
      type: Number,
      default: null,
    },
    currentOdometerAtTrigger: {
      type: Number,
      default: null,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Completed', 'Dismissed'],
      default: 'Active',
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'maintenanceReminders',
    timestamps: true,
  }
);

maintenanceReminderSchema.index(
  { vehicleId: 1, reminderType: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Active' },
  }
);

module.exports = mongoose.model('MaintenanceReminder', maintenanceReminderSchema);
module.exports.REMINDER_TYPES = REMINDER_TYPES;
