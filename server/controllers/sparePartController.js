const { runInTransaction } = require('../config/db');
const SparePart = require('../models/SparePart');
const InventoryTransaction = require('../models/InventoryTransaction');
const ServiceRecord = require('../models/ServiceRecord');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { logAudit } = require('../services/auditService');
const { notifyAllStaff } = require('../services/notificationService');

// GET /api/spareparts
const getSpareParts = asyncHandler(async (req, res) => {
  const { search = '', category = '', lowStock = '', page = 1, limit = 15 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));

  const filter = {};
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ partName: rx }, { partCode: rx }, { manufacturer: rx }, { supplierName: rx }];
  }
  if (category) {
    filter.category = category;
  }
  if (lowStock === 'true') {
    filter.$expr = { $lte: ['$availableQuantity', '$minimumStockLevel'] };
  }

  const [total, parts, valuationAgg] = await Promise.all([
    SparePart.countDocuments(filter),
    SparePart.find(filter)
      .sort({ partName: 1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    SparePart.aggregate([
      {
        $group: {
          _id: null,
          totalSkus: { $sum: 1 },
          totalUnits: { $sum: '$availableQuantity' },
          totalPurchaseValue: { $sum: { $multiply: ['$availableQuantity', '$purchasePrice'] } },
          totalRetailValue: { $sum: { $multiply: ['$availableQuantity', '$sellingPrice'] } },
          lowStockCount: {
            $sum: {
              $cond: [{ $lte: ['$availableQuantity', '$minimumStockLevel'] }, 1, 0],
            },
          },
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    data: parts,
    summary: valuationAgg[0] || {
      totalSkus: 0,
      totalUnits: 0,
      totalPurchaseValue: 0,
      totalRetailValue: 0,
      lowStockCount: 0,
    },
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// POST /api/spareparts
const createSparePart = asyncHandler(async (req, res) => {
  const code = req.body.partCode.toUpperCase().replace(/\s+/g, '');
  const existing = await SparePart.findOne({ partCode: code });
  if (existing) {
    throw new ApiError(409, `Spare part with code ${code} already exists.`);
  }

  const created = await runInTransaction(async (session) => {
    const doc = { ...req.body, partCode: code };
    const [part] = session
      ? await SparePart.create([doc], { session })
      : [await SparePart.create(doc)];

    if (part.availableQuantity > 0) {
      const tx = {
        sparePartId: part._id,
        partName: part.partName,
        partCode: part.partCode,
        transactionType: 'Stock In',
        quantity: part.availableQuantity,
        previousQuantity: 0,
        newQuantity: part.availableQuantity,
        unitCost: part.purchasePrice,
        notes: 'Initial spare part stock entry',
        performedBy: req.user._id,
      };
      if (session) {
        await InventoryTransaction.create([tx], { session });
      } else {
        await InventoryTransaction.create(tx);
      }
    }

    await logAudit(
      {
        user: req.user,
        action: 'SPARE_PART_CREATED',
        entityType: 'SparePart',
        entityId: part._id,
        description: `Added spare part ${part.partName} (${part.partCode}) with qty ${part.availableQuantity}.`,
      },
      session
    );

    return part;
  });

  res.status(201).json({
    success: true,
    data: created,
  });
});

// PUT /api/spareparts/:id
const updateSparePart = asyncHandler(async (req, res) => {
  const updated = await runInTransaction(async (session) => {
    const part = await SparePart.findById(req.params.id).session(session || null);
    if (!part) {
      throw new ApiError(404, 'Spare part not found.');
    }

    if (req.body.partCode) {
      const code = req.body.partCode.toUpperCase().replace(/\s+/g, '');
      if (code !== part.partCode) {
        const dup = await SparePart.findOne({ partCode: code, _id: { $ne: part._id } }).session(
          session || null
        );
        if (dup) {
          throw new ApiError(409, `Part code ${code} is already in use.`);
        }
        part.partCode = code;
      }
    }

    const previousQty = part.availableQuantity;
    const fields = [
      'partName',
      'category',
      'manufacturer',
      'description',
      'purchasePrice',
      'sellingPrice',
      'minimumStockLevel',
      'supplierName',
      'supplierContact',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        part[f] = req.body[f];
      }
    }

    if (req.body.availableQuantity !== undefined && Number(req.body.availableQuantity) !== previousQty) {
      const newQty = Number(req.body.availableQuantity);
      if (newQty < 0) {
        throw new ApiError(400, 'Available quantity cannot be negative.');
      }
      part.availableQuantity = newQty;
      const diff = newQty - previousQty;
      const tx = {
        sparePartId: part._id,
        partName: part.partName,
        partCode: part.partCode,
        transactionType: diff > 0 ? 'Stock In' : 'Adjustment',
        quantity: Math.abs(diff),
        previousQuantity: previousQty,
        newQuantity: newQty,
        unitCost: part.purchasePrice,
        notes: 'Manual inventory update',
        performedBy: req.user._id,
      };
      if (session) {
        await InventoryTransaction.create([tx], { session });
      } else {
        await InventoryTransaction.create(tx);
      }
    }

    await part.save({ session });

    await logAudit(
      {
        user: req.user,
        action: 'SPARE_PART_UPDATED',
        entityType: 'SparePart',
        entityId: part._id,
        description: `Updated spare part ${part.partName} (${part.partCode}).`,
      },
      session
    );

    return part;
  });

  res.json({
    success: true,
    data: updated,
  });
});

// PATCH /api/spareparts/:id/stock
const adjustStock = asyncHandler(async (req, res) => {
  const { transactionType, quantity, notes } = req.body;
  const qty = Number(quantity);

  const result = await runInTransaction(async (session) => {
    const part = await SparePart.findById(req.params.id).session(session || null);
    if (!part) {
      throw new ApiError(404, 'Spare part not found.');
    }

    const previousQuantity = part.availableQuantity;
    let updatedPart;

    if (transactionType === 'Stock In' || transactionType === 'Return') {
      updatedPart = await SparePart.findByIdAndUpdate(
        part._id,
        { $inc: { availableQuantity: qty } },
        { new: true, session: session || undefined }
      );
    } else {
      // Stock Out or negative Adjustment
      updatedPart = await SparePart.findOneAndUpdate(
        { _id: part._id, availableQuantity: { $gte: qty } },
        { $inc: { availableQuantity: -qty } },
        { new: true, session: session || undefined }
      );
      if (!updatedPart) {
        throw new ApiError(
          409,
          `Cannot deduct ${qty} units from ${part.partName}. Only ${part.availableQuantity} in stock.`
        );
      }
    }

    const txDoc = {
      sparePartId: updatedPart._id,
      partName: updatedPart.partName,
      partCode: updatedPart.partCode,
      transactionType,
      quantity: qty,
      previousQuantity,
      newQuantity: updatedPart.availableQuantity,
      unitCost: updatedPart.purchasePrice,
      notes: notes || `${transactionType} recorded`,
      performedBy: req.user._id,
    };

    const [transaction] = session
      ? await InventoryTransaction.create([txDoc], { session })
      : [await InventoryTransaction.create(txDoc)];

    if (updatedPart.availableQuantity <= updatedPart.minimumStockLevel) {
      await notifyAllStaff(
        {
          type: 'Low Stock',
          title: `Low Stock Alert: ${updatedPart.partCode}`,
          message: `${updatedPart.partName} stock is ${updatedPart.availableQuantity} (Min: ${updatedPart.minimumStockLevel}).`,
          link: '/staff/inventory',
          dedupePrefix: `lowstock:${updatedPart._id}:${updatedPart.availableQuantity}`,
        },
        session
      );
    }

    await logAudit(
      {
        user: req.user,
        action: 'INVENTORY_ADJUSTMENT',
        entityType: 'SparePart',
        entityId: updatedPart._id,
        description: `${transactionType} of ${qty} units for ${updatedPart.partCode} (${previousQuantity} -> ${updatedPart.availableQuantity}).`,
      },
      session
    );

    return { part: updatedPart, transaction };
  });

  res.json({
    success: true,
    data: result.part,
    transaction: result.transaction,
  });
});

// DELETE /api/spareparts/:id
const deleteSparePart = asyncHandler(async (req, res) => {
  const part = await SparePart.findById(req.params.id);
  if (!part) {
    throw new ApiError(404, 'Spare part not found.');
  }

  const usedInJobCards = await ServiceRecord.countDocuments({
    'partsUsed.sparePartId': part._id,
  });
  if (usedInJobCards > 0) {
    throw new ApiError(
      409,
      `Cannot delete spare part ${part.partCode} because it is referenced in ${usedInJobCards} service record(s).`
    );
  }

  await InventoryTransaction.deleteMany({ sparePartId: part._id });
  await part.deleteOne();

  await logAudit({
    user: req.user,
    action: 'SPARE_PART_DELETED',
    entityType: 'SparePart',
    entityId: req.params.id,
    description: `Deleted spare part ${part.partName} (${part.partCode}).`,
  });

  res.json({
    success: true,
    message: 'Spare part deleted successfully.',
  });
});

// GET /api/spareparts/transactions
const getInventoryTransactions = asyncHandler(async (req, res) => {
  const { sparePartId = '', transactionType = '', page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

  const filter = {};
  if (sparePartId) filter.sparePartId = sparePartId;
  if (transactionType) filter.transactionType = transactionType;

  const [total, transactions] = await Promise.all([
    InventoryTransaction.countDocuments(filter),
    InventoryTransaction.find(filter)
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: transactions,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

module.exports = {
  getSpareParts,
  createSparePart,
  updateSparePart,
  adjustStock,
  deleteSparePart,
  getInventoryTransactions,
};
