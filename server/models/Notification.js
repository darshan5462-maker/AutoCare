const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      default: null,
    },
    type: {
      type: String,
      enum: [
        'Appointment Approved',
        'Appointment Rejected',
        'Service Status Updated',
        'Service Completed',
        'Payment Confirmation',
        'Upcoming Maintenance',
        'Overdue Maintenance',
        'Low Stock',
        'General',
      ],
      default: 'General',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    link: {
      type: String,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    dedupeKey: {
      type: String,
      default: null,
    },
  },
  {
    collection: 'notifications',
    timestamps: true,
  }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index(
  { userId: 1, dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      dedupeKey: { $type: 'string' },
    },
  }
);

module.exports = mongoose.model('Notification', notificationSchema);
