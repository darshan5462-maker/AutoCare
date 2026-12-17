const mongoose = require('mongoose');

const PART_CATEGORIES = [
  'Engine',
  'Brakes',
  'Filters',
  'Electrical',
  'Suspension',
  'Fluids & Lubricants',
  'Tyres & Wheels',
  'Body & Exterior',
  'Transmission',
  'AC & Cooling',
  'Other',
];

const sparePartSchema = new mongoose.Schema(
  {
    partName: {
      type: String,
      required: [true, 'Part name is required'],
      trim: true,
    },
    partCode: {
      type: String,
      required: [true, 'Part code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: PART_CATEGORIES,
      required: true,
      default: 'Other',
      index: true,
    },
    manufacturer: {
      type: String,
      trim: true,
      default: 'OEM',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    purchasePrice: {
      type: Number,
      required: true,
      min: 0,
    },
    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    availableQuantity: {
      type: Number,
      required: true,
      min: [0, 'Available quantity cannot be negative'],
      default: 0,
    },
    minimumStockLevel: {
      type: Number,
      required: true,
      min: 0,
      default: 5,
    },
    supplierName: {
      type: String,
      trim: true,
      default: '',
    },
    supplierContact: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    collection: 'spareparts',
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

sparePartSchema.index({ partName: 'text', partCode: 'text', manufacturer: 'text' });
sparePartSchema.index({ availableQuantity: 1, minimumStockLevel: 1 });

sparePartSchema.virtual('isLowStock').get(function isLowStock() {
  return this.availableQuantity <= this.minimumStockLevel;
});

module.exports = mongoose.model('SparePart', sparePartSchema);
module.exports.PART_CATEGORIES = PART_CATEGORIES;
