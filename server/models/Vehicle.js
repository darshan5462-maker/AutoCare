const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer is required'],
      index: true,
    },
    registrationNumber: {
      type: String,
      required: [true, 'Registration number is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    make: {
      type: String,
      required: [true, 'Vehicle make is required'],
      trim: true,
    },
    model: {
      type: String,
      required: [true, 'Vehicle model is required'],
      trim: true,
    },
    manufacturingYear: {
      type: Number,
      required: [true, 'Manufacturing year is required'],
      min: 1970,
      max: 2035,
    },
    vehicleType: {
      type: String,
      enum: ['Hatchback', 'Sedan', 'SUV', 'Motorcycle', 'Commercial', 'Other'],
      default: 'Hatchback',
    },
    fuelType: {
      type: String,
      enum: ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'],
      default: 'Petrol',
    },
    colour: {
      type: String,
      trim: true,
      default: 'Silver',
    },
    vinNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    engineNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    currentOdometer: {
      type: Number,
      required: true,
      min: [0, 'Odometer reading cannot be negative'],
      default: 0,
    },
    lastServiceDate: {
      type: Date,
      default: null,
    },
    nextServiceDueDate: {
      type: Date,
      default: null,
      index: true,
    },
    nextServiceDueOdometer: {
      type: Number,
      min: 0,
      default: 10000,
    },
    insuranceExpiryDate: {
      type: Date,
      default: null,
      index: true,
    },
    vehicleImage: {
      type: String,
      default: '',
    },
  },
  {
    collection: 'vehicles',
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

vehicleSchema.index({ customerId: 1, createdAt: -1 });
vehicleSchema.index({ make: 1, fuelType: 1, manufacturingYear: -1 });

vehicleSchema.virtual('displayName').get(function displayName() {
  return `${this.make} ${this.model} (${this.registrationNumber})`;
});

module.exports = mongoose.model('Vehicle', vehicleSchema);
