const mongoose = require('mongoose');

const TRANSACTION_TYPES = ['Stock In', 'Stock Out', 'Adjustment', 'Return'];

const inventoryTransactionSchema = new mongoose.Schema(
  {
    sparePartId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SparePart',
      required: true,
      index: true,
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
    serviceRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceRecord',
      default: null,
      index: true,
    },
    jobCardNumber: {
      type: String,
      trim: true,
      default: '',
    },
    transactionType: {
      type: String,
      enum: TRANSACTION_TYPES,
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    previousQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    newQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    unitCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    collection: 'inventorytransactions',
    timestamps: true,
  }
);

inventoryTransactionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
module.exports.TRANSACTION_TYPES = TRANSACTION_TYPES;
