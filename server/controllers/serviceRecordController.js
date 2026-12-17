const mongoose = require('mongoose');
const dayjs = require('dayjs');
const config = require('../config/env');
const { runInTransaction } = require('../config/db');
const ServiceRecord = require('../models/ServiceRecord');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const SparePart = require('../models/SparePart');
const InventoryTransaction = require('../models/InventoryTransaction');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/sanitize');
const { getNextSequence } = require('../utils/sequence');
const { calculateInvoiceTotals, round2 } = require('../utils/calculations');
const { logAudit } = require('../services/auditService');
const { createNotification, notifyAllStaff } = require('../services/notificationService');
const { scheduleNextMaintenanceAfterService } = require('../services/maintenanceService');

async function recalculateEmbeddedInvoiceIfGenerated(serviceRecordId, session = null) {
  const sr = await ServiceRecord.findById(serviceRecordId).session(session || null);
  if (!sr || !sr.invoice || !sr.invoice.isGenerated) return sr;

  const totals = calculateInvoiceTotals({
    tasks: sr.tasks,
    partsUsed: sr.partsUsed,
    additionalCharges: sr.invoice.additionalCharges,
    discount: sr.invoice.discount,
    gstRate: sr.invoice.gstRate ?? config.gstRate,
    amountPaid: sr.invoice.amountPaid,
  });

  sr.invoice.labourTotal = totals.labourTotal;
  sr.invoice.partsTotal = totals.partsTotal;
  sr.invoice.subtotal = totals.subtotal;
  sr.invoice.taxableAmount = totals.taxableAmount;
  sr.invoice.gstAmount = totals.gstAmount;
  sr.invoice.grandTotal = totals.grandTotal;
  sr.invoice.balanceAmount = totals.balanceAmount;
  sr.invoice.paymentStatus = totals.paymentStatus;

  await sr.save({ session });
  return sr;
}

// GET /api/service-records
const getServiceRecords = asyncHandler(async (req, res) => {
  const {
    search = '',
    status = '',
    category = '',
    mechanic = '',
    startDate = '',
    endDate = '',
    page = 1,
    limit = 10,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));

  const filter = {};
  if (req.user.role === 'customer') {
    filter.customerId = req.user._id;
  }

  if (status) {
    filter.serviceStatus = status;
  }
  if (category) {
    filter.serviceCategory = category;
  }
  if (mechanic) {
    filter.mechanicName = new RegExp(escapeRegex(mechanic), 'i');
  }

  if (startDate || endDate) {
    filter.checkInDate = {};
    if (startDate) filter.checkInDate.$gte = dayjs(startDate).startOf('day').toDate();
    if (endDate) filter.checkInDate.$lte = dayjs(endDate).endOf('day').toDate();
  }

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const [matchingCustomers, matchingVehicles] = await Promise.all([
      User.find({ $or: [{ name: rx }, { phone: rx }, { email: rx }] }).select('_id'),
      Vehicle.find({ $or: [{ registrationNumber: rx }, { make: rx }, { model: rx }] }).select('_id'),
    ]);
    filter.$or = [
      { jobCardNumber: rx },
      { mechanicName: rx },
      { complaintDescription: rx },
      { 'invoice.invoiceNumber': rx },
      { customerId: { $in: matchingCustomers.map((c) => c._id) } },
      { vehicleId: { $in: matchingVehicles.map((v) => v._id) } },
    ];
  }

  const [total, records] = await Promise.all([
    ServiceRecord.countDocuments(filter),
    ServiceRecord.find(filter)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'registrationNumber make model vehicleType currentOdometer')
      .populate('assignedStaff', 'name designation')
      .sort({ checkInDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
  ]);

  res.json({
    success: true,
    data: records,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

// POST /api/service-records
const createServiceRecord = asyncHandler(async (req, res) => {
  const {
    appointmentId,
    customerId,
    vehicleId,
    serviceCategory,
    assignedStaff,
    mechanicName,
    checkInDate,
    odometerAtService,
    complaintDescription,
    inspectionNotes,
    estimatedDeliveryDate,
  } = req.body;

  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found.');
  }

  if (Number(odometerAtService) < vehicle.currentOdometer) {
    throw new ApiError(
      400,
      `Service odometer (${odometerAtService} km) cannot be less than vehicle's current odometer (${vehicle.currentOdometer} km).`
    );
  }

  const jobCardNumber = await getNextSequence('JC');

  const record = await ServiceRecord.create({
    jobCardNumber,
    appointmentId: appointmentId || null,
    customerId: customerId || vehicle.customerId,
    vehicleId,
    serviceCategory: serviceCategory || 'General Service',
    assignedStaff: assignedStaff || req.user._id,
    mechanicName: mechanicName || 'Senior Technician',
    checkInDate: checkInDate ? new Date(checkInDate) : new Date(),
    odometerAtService: Number(odometerAtService),
    complaintDescription,
    inspectionNotes: inspectionNotes || '',
    estimatedDeliveryDate: estimatedDeliveryDate
      ? new Date(estimatedDeliveryDate)
      : dayjs().add(1, 'day').toDate(),
    serviceStatus: 'Booked',
  });

  if (Number(odometerAtService) > vehicle.currentOdometer) {
    vehicle.currentOdometer = Number(odometerAtService);
    await vehicle.save();
  }

  await createNotification({
    userId: record.customerId,
    vehicleId: vehicle._id,
    type: 'Service Status Updated',
    title: `Job Card ${jobCardNumber} Opened`,
    message: `Your ${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber}) has been checked in under Job Card ${jobCardNumber}.`,
    link: '/customer/services',
  });

  await logAudit({
    user: req.user,
    action: 'JOB_CARD_CREATED',
    entityType: 'ServiceRecord',
    entityId: record._id,
    description: `Created Job Card ${jobCardNumber} for ${vehicle.registrationNumber}.`,
  });

  const populated = await ServiceRecord.findById(record._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model currentOdometer')
    .populate('assignedStaff', 'name designation');

  res.status(201).json({
    success: true,
    data: populated,
  });
});

// GET /api/service-records/:id
const getServiceRecordById = asyncHandler(async (req, res) => {
  const record = await ServiceRecord.findById(req.params.id)
    .populate('customerId', 'name email phone address city state pinCode')
    .populate('vehicleId', 'registrationNumber make model manufacturingYear vehicleType fuelType currentOdometer')
    .populate('assignedStaff', 'name designation phone')
    .populate('appointmentId', 'appointmentNumber preferredDate preferredTime');

  if (!record) {
    throw new ApiError(404, 'Service record not found.');
  }

  if (
    req.user.role === 'customer' &&
    String(record.customerId._id) !== String(req.user._id)
  ) {
    throw new ApiError(403, 'Access denied. You can only view your own service records.');
  }

  const payments = await Payment.find({ serviceRecordId: record._id }).sort({ paymentDate: -1 });

  res.json({
    success: true,
    data: {
      record,
      payments,
    },
  });
});

// PUT /api/service-records/:id
const updateServiceRecord = asyncHandler(async (req, res) => {
  const record = await ServiceRecord.findById(req.params.id);
  if (!record) {
    throw new ApiError(404, 'Service record not found.');
  }

  const fields = [
    'serviceCategory',
    'assignedStaff',
    'mechanicName',
    'odometerAtService',
    'complaintDescription',
    'inspectionNotes',
  ];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      record[field] = req.body[field];
    }
  }
  if (req.body.estimatedDeliveryDate !== undefined) {
    record.estimatedDeliveryDate = req.body.estimatedDeliveryDate
      ? new Date(req.body.estimatedDeliveryDate)
      : null;
  }

  await record.save();

  await logAudit({
    user: req.user,
    action: 'JOB_CARD_UPDATED',
    entityType: 'ServiceRecord',
    entityId: record._id,
    description: `Updated Job Card ${record.jobCardNumber} details.`,
  });

  const populated = await ServiceRecord.findById(record._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

// PATCH /api/service-records/:id/status
const updateServiceStatus = asyncHandler(async (req, res) => {
  const { serviceStatus, inspectionNotes } = req.body;

  const updated = await runInTransaction(async (session) => {
    const record = await ServiceRecord.findById(req.params.id)
      .populate('vehicleId', 'registrationNumber make model')
      .session(session || null);

    if (!record) {
      throw new ApiError(404, 'Service record not found.');
    }

    const previousStatus = record.serviceStatus;
    record.serviceStatus = serviceStatus;
    if (inspectionNotes !== undefined) {
      record.inspectionNotes = inspectionNotes;
    }

    if (serviceStatus === 'Delivered' && !record.actualDeliveryDate) {
      record.actualDeliveryDate = new Date();
    }

    await record.save({ session });

    // On completion or delivery, schedule next maintenance cycle & mark previous reminders completed
    if (['Completed', 'Delivered'].includes(serviceStatus) && !['Completed', 'Delivered'].includes(previousStatus)) {
      await scheduleNextMaintenanceAfterService(
        record.vehicleId._id || record.vehicleId,
        record.odometerAtService,
        new Date(),
        session
      );
    }

    const isCompleted = ['Completed', 'Delivered'].includes(serviceStatus);
    await createNotification(
      {
        userId: record.customerId,
        vehicleId: record.vehicleId._id || record.vehicleId,
        type: isCompleted ? 'Service Completed' : 'Service Status Updated',
        title: `Job Card ${record.jobCardNumber}: ${serviceStatus}`,
        message: `Service status for ${record.vehicleId?.registrationNumber || 'your vehicle'} changed from ${previousStatus} to ${serviceStatus}.`,
        link: '/customer/services',
      },
      session
    );

    await logAudit(
      {
        user: req.user,
        action: 'JOB_STATUS_UPDATED',
        entityType: 'ServiceRecord',
        entityId: record._id,
        description: `Job Card ${record.jobCardNumber} status moved from ${previousStatus} to ${serviceStatus}.`,
      },
      session
    );

    return record;
  });

  const populated = await ServiceRecord.findById(updated._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model currentOdometer nextServiceDueDate nextServiceDueOdometer')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

// POST /api/service-records/:id/tasks (Demonstrates MongoDB $push)
const addTask = asyncHandler(async (req, res) => {
  const { taskName, description, technicianName, labourCost, taskStatus, notes } = req.body;

  const newTask = {
    _id: new mongoose.Types.ObjectId(),
    taskName,
    description: description || '',
    technicianName: technicianName || 'Senior Technician',
    labourCost: round2(labourCost),
    taskStatus: taskStatus || 'Pending',
    notes: notes || '',
    completionDate: taskStatus === 'Done' ? new Date() : null,
  };

  const record = await ServiceRecord.findByIdAndUpdate(
    req.params.id,
    { $push: { tasks: newTask } },
    { new: true, runValidators: true }
  );

  if (!record) {
    throw new ApiError(404, 'Service record not found.');
  }

  await recalculateEmbeddedInvoiceIfGenerated(record._id);

  await logAudit({
    user: req.user,
    action: 'TASK_ADDED',
    entityType: 'ServiceRecord',
    entityId: record._id,
    description: `Added task '${taskName}' (Rs. ${newTask.labourCost}) to ${record.jobCardNumber}.`,
  });

  const populated = await ServiceRecord.findById(record._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.status(201).json({
    success: true,
    data: populated,
  });
});

// PUT /api/service-records/:id/tasks/:taskId (Demonstrates MongoDB positional $ operator)
const updateTask = asyncHandler(async (req, res) => {
  const { id, taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid task ID.');
  }

  const setUpdates = {};
  if (req.body.taskName !== undefined) setUpdates['tasks.$.taskName'] = req.body.taskName;
  if (req.body.description !== undefined) setUpdates['tasks.$.description'] = req.body.description;
  if (req.body.technicianName !== undefined) setUpdates['tasks.$.technicianName'] = req.body.technicianName;
  if (req.body.labourCost !== undefined) setUpdates['tasks.$.labourCost'] = round2(req.body.labourCost);
  if (req.body.notes !== undefined) setUpdates['tasks.$.notes'] = req.body.notes;
  if (req.body.taskStatus !== undefined) {
    setUpdates['tasks.$.taskStatus'] = req.body.taskStatus;
    setUpdates['tasks.$.completionDate'] = req.body.taskStatus === 'Done' ? new Date() : null;
  }

  const record = await ServiceRecord.findOneAndUpdate(
    { _id: id, 'tasks._id': taskId },
    { $set: setUpdates },
    { new: true, runValidators: true }
  );

  if (!record) {
    throw new ApiError(404, 'Service record or task not found.');
  }

  await recalculateEmbeddedInvoiceIfGenerated(record._id);

  await logAudit({
    user: req.user,
    action: 'TASK_UPDATED',
    entityType: 'ServiceRecord',
    entityId: record._id,
    description: `Updated nested task ${taskId} on Job Card ${record.jobCardNumber}.`,
  });

  const populated = await ServiceRecord.findById(record._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

// DELETE /api/service-records/:id/tasks/:taskId (Demonstrates MongoDB $pull)
const deleteTask = asyncHandler(async (req, res) => {
  const { id, taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    throw new ApiError(400, 'Invalid task ID.');
  }

  const record = await ServiceRecord.findOneAndUpdate(
    { _id: id, 'tasks._id': taskId },
    { $pull: { tasks: { _id: new mongoose.Types.ObjectId(taskId) } } },
    { new: true }
  );

  if (!record) {
    throw new ApiError(404, 'Service record or task not found.');
  }

  await recalculateEmbeddedInvoiceIfGenerated(record._id);

  await logAudit({
    user: req.user,
    action: 'TASK_DELETED',
    entityType: 'ServiceRecord',
    entityId: record._id,
    description: `Removed task ${taskId} from Job Card ${record.jobCardNumber}.`,
  });

  const populated = await ServiceRecord.findById(record._id)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

// POST /api/service-records/:id/parts (Atomic inventory deduction + Transaction + $push/arrayFilters)
const addPart = asyncHandler(async (req, res) => {
  const { sparePartId, quantity } = req.body;
  const qty = Number(quantity);

  const updatedRecordId = await runInTransaction(async (session) => {
    const sr = await ServiceRecord.findById(req.params.id).session(session || null);
    if (!sr) {
      throw new ApiError(404, 'Service record not found.');
    }

    // Atomic conditional update prevents negative stock under concurrency
    const sparePart = await SparePart.findOneAndUpdate(
      { _id: sparePartId, availableQuantity: { $gte: qty } },
      { $inc: { availableQuantity: -qty } },
      { new: true, session: session || undefined }
    );

    if (!sparePart) {
      const exists = await SparePart.findById(sparePartId).session(session || null);
      if (!exists) {
        throw new ApiError(404, 'Spare part not found.');
      }
      throw new ApiError(
        409,
        `Insufficient stock for ${exists.partName}. Available: ${exists.availableQuantity}, Requested: ${qty}.`
      );
    }

    const previousQuantity = sparePart.availableQuantity + qty;
    const existingPart = sr.partsUsed.find(
      (p) => String(p.sparePartId) === String(sparePart._id)
    );

    if (existingPart) {
      const newQty = existingPart.quantity + qty;
      const newTotal = round2(newQty * sparePart.sellingPrice);
      await ServiceRecord.updateOne(
        { _id: sr._id },
        {
          $set: {
            'partsUsed.$[elem].quantity': newQty,
            'partsUsed.$[elem].unitPrice': sparePart.sellingPrice,
            'partsUsed.$[elem].totalPrice': newTotal,
          },
        },
        {
          arrayFilters: [{ 'elem._id': existingPart._id }],
          session: session || undefined,
        }
      );
    } else {
      await ServiceRecord.updateOne(
        { _id: sr._id },
        {
          $push: {
            partsUsed: {
              _id: new mongoose.Types.ObjectId(),
              sparePartId: sparePart._id,
              partName: sparePart.partName,
              partCode: sparePart.partCode,
              quantity: qty,
              unitPrice: sparePart.sellingPrice,
              totalPrice: round2(qty * sparePart.sellingPrice),
            },
          },
        },
        { session: session || undefined }
      );
    }

    const txDoc = {
      sparePartId: sparePart._id,
      partName: sparePart.partName,
      partCode: sparePart.partCode,
      serviceRecordId: sr._id,
      jobCardNumber: sr.jobCardNumber,
      transactionType: 'Stock Out',
      quantity: qty,
      previousQuantity,
      newQuantity: sparePart.availableQuantity,
      unitCost: sparePart.sellingPrice,
      notes: `Issued to Job Card ${sr.jobCardNumber}`,
      performedBy: req.user._id,
    };

    if (session) {
      await InventoryTransaction.create([txDoc], { session });
    } else {
      await InventoryTransaction.create(txDoc);
    }

    await recalculateEmbeddedInvoiceIfGenerated(sr._id, session);

    if (sparePart.availableQuantity <= sparePart.minimumStockLevel) {
      await notifyAllStaff(
        {
          type: 'Low Stock',
          title: `Low Stock: ${sparePart.partCode}`,
          message: `${sparePart.partName} dropped to ${sparePart.availableQuantity} units (Min: ${sparePart.minimumStockLevel}).`,
          link: '/staff/inventory',
          dedupePrefix: `lowstock:${sparePart._id}:${sparePart.availableQuantity}`,
        },
        session
      );
    }

    await logAudit(
      {
        user: req.user,
        action: 'PARTS_CONSUMED',
        entityType: 'ServiceRecord',
        entityId: sr._id,
        description: `Issued ${qty}x ${sparePart.partName} (${sparePart.partCode}) to ${sr.jobCardNumber}.`,
      },
      session
    );

    return sr._id;
  });

  const populated = await ServiceRecord.findById(updatedRecordId)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.status(201).json({
    success: true,
    data: populated,
  });
});

// PUT /api/service-records/:id/parts/:partId (Adjust part quantity safely with arrayFilters)
const updatePart = asyncHandler(async (req, res) => {
  const { id, partId } = req.params;
  if (!mongoose.isValidObjectId(partId)) {
    throw new ApiError(400, 'Invalid embedded part ID.');
  }

  const newQty = Number(req.body.quantity);

  const updatedRecordId = await runInTransaction(async (session) => {
    const sr = await ServiceRecord.findById(id).session(session || null);
    if (!sr) {
      throw new ApiError(404, 'Service record not found.');
    }
    if (['Completed', 'Delivered'].includes(sr.serviceStatus)) {
      throw new ApiError(400, 'Cannot modify spare parts on a completed or delivered job card.');
    }

    const embeddedPart = sr.partsUsed.id(partId);
    if (!embeddedPart) {
      throw new ApiError(404, 'Part entry not found in this job card.');
    }

    const delta = newQty - embeddedPart.quantity;
    if (delta === 0) {
      return sr._id;
    }

    let sparePart;
    let previousQuantity;

    if (delta > 0) {
      sparePart = await SparePart.findOneAndUpdate(
        { _id: embeddedPart.sparePartId, availableQuantity: { $gte: delta } },
        { $inc: { availableQuantity: -delta } },
        { new: true, session: session || undefined }
      );
      if (!sparePart) {
        const exists = await SparePart.findById(embeddedPart.sparePartId).session(session || null);
        throw new ApiError(
          409,
          `Insufficient stock for ${exists?.partName || embeddedPart.partName}. Available: ${exists?.availableQuantity ?? 0}, Additional needed: ${delta}.`
        );
      }
      previousQuantity = sparePart.availableQuantity + delta;
    } else {
      const restoreQty = Math.abs(delta);
      sparePart = await SparePart.findByIdAndUpdate(
        embeddedPart.sparePartId,
        { $inc: { availableQuantity: restoreQty } },
        { new: true, session: session || undefined }
      );
      previousQuantity = sparePart.availableQuantity - restoreQty;
    }

    const newTotal = round2(newQty * embeddedPart.unitPrice);
    await ServiceRecord.updateOne(
      { _id: sr._id },
      {
        $set: {
          'partsUsed.$[elem].quantity': newQty,
          'partsUsed.$[elem].totalPrice': newTotal,
        },
      },
      {
        arrayFilters: [{ 'elem._id': new mongoose.Types.ObjectId(partId) }],
        session: session || undefined,
      }
    );

    const txDoc = {
      sparePartId: sparePart._id,
      partName: sparePart.partName,
      partCode: sparePart.partCode,
      serviceRecordId: sr._id,
      jobCardNumber: sr.jobCardNumber,
      transactionType: delta > 0 ? 'Stock Out' : 'Return',
      quantity: Math.abs(delta),
      previousQuantity,
      newQuantity: sparePart.availableQuantity,
      unitCost: embeddedPart.unitPrice,
      notes: `Adjusted quantity from ${embeddedPart.quantity} to ${newQty} on ${sr.jobCardNumber}`,
      performedBy: req.user._id,
    };

    if (session) {
      await InventoryTransaction.create([txDoc], { session });
    } else {
      await InventoryTransaction.create(txDoc);
    }

    await recalculateEmbeddedInvoiceIfGenerated(sr._id, session);

    await logAudit(
      {
        user: req.user,
        action: 'PARTS_QUANTITY_ADJUSTED',
        entityType: 'ServiceRecord',
        entityId: sr._id,
        description: `Adjusted ${sparePart.partCode} quantity to ${newQty} on ${sr.jobCardNumber}.`,
      },
      session
    );

    return sr._id;
  });

  const populated = await ServiceRecord.findById(updatedRecordId)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

// DELETE /api/service-records/:id/parts/:partId (Demonstrates $pull + stock restoration)
const deletePart = asyncHandler(async (req, res) => {
  const { id, partId } = req.params;
  if (!mongoose.isValidObjectId(partId)) {
    throw new ApiError(400, 'Invalid embedded part ID.');
  }

  const updatedRecordId = await runInTransaction(async (session) => {
    const sr = await ServiceRecord.findById(id).session(session || null);
    if (!sr) {
      throw new ApiError(404, 'Service record not found.');
    }

    if (['Completed', 'Delivered'].includes(sr.serviceStatus)) {
      throw new ApiError(400, 'Cannot remove parts from a completed or delivered job card.');
    }

    const embeddedPart = sr.partsUsed.id(partId);
    if (!embeddedPart) {
      throw new ApiError(404, 'Part entry not found in this job card.');
    }

    await ServiceRecord.updateOne(
      { _id: sr._id },
      { $pull: { partsUsed: { _id: new mongoose.Types.ObjectId(partId) } } },
      { session: session || undefined }
    );

    // Restore stock for uncompleted job card
    const restored = await SparePart.findByIdAndUpdate(
      embeddedPart.sparePartId,
      { $inc: { availableQuantity: embeddedPart.quantity } },
      { new: true, session: session || undefined }
    );

    if (restored) {
      const txDoc = {
        sparePartId: restored._id,
        partName: restored.partName,
        partCode: restored.partCode,
        serviceRecordId: sr._id,
        jobCardNumber: sr.jobCardNumber,
        transactionType: 'Return',
        quantity: embeddedPart.quantity,
        previousQuantity: restored.availableQuantity - embeddedPart.quantity,
        newQuantity: restored.availableQuantity,
        unitCost: embeddedPart.unitPrice,
        notes: `Restored from uncompleted Job Card ${sr.jobCardNumber}`,
        performedBy: req.user._id,
      };
      if (session) {
        await InventoryTransaction.create([txDoc], { session });
      } else {
        await InventoryTransaction.create(txDoc);
      }
    }

    await recalculateEmbeddedInvoiceIfGenerated(sr._id, session);

    await logAudit(
      {
        user: req.user,
        action: 'PARTS_RETURNED',
        entityType: 'ServiceRecord',
        entityId: sr._id,
        description: `Removed ${embeddedPart.quantity}x ${embeddedPart.partCode} from ${sr.jobCardNumber} and restored stock.`,
      },
      session
    );

    return sr._id;
  });

  const populated = await ServiceRecord.findById(updatedRecordId)
    .populate('customerId', 'name email phone')
    .populate('vehicleId', 'registrationNumber make model')
    .populate('assignedStaff', 'name designation');

  res.json({
    success: true,
    data: populated,
  });
});

module.exports = {
  getServiceRecords,
  createServiceRecord,
  getServiceRecordById,
  updateServiceRecord,
  updateServiceStatus,
  addTask,
  updateTask,
  deleteTask,
  addPart,
  updatePart,
  deletePart,
  recalculateEmbeddedInvoiceIfGenerated,
};
