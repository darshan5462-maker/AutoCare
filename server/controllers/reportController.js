const dayjs = require('dayjs');
const ServiceRecord = require('../models/ServiceRecord');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Appointment = require('../models/Appointment');
const SparePart = require('../models/SparePart');
const Payment = require('../models/Payment');
const MaintenanceReminder = require('../models/MaintenanceReminder');
const InventoryTransaction = require('../models/InventoryTransaction');
const asyncHandler = require('../utils/asyncHandler');

function buildDateMatch(field, startDate, endDate) {
  if (!startDate && !endDate) return null;
  const range = {};
  if (startDate) range.$gte = dayjs(startDate).startOf('day').toDate();
  if (endDate) range.$lte = dayjs(endDate).endOf('day').toDate();
  return { [field]: range };
}

// GET /api/reports/overview
const getOverview = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '' } = req.query;
  const todayStart = dayjs().startOf('day').toDate();
  const todayEnd = dayjs().endOf('day').toDate();
  const monthStart = dayjs().startOf('month').toDate();

  const dateMatch = buildDateMatch('checkInDate', startDate, endDate);

  const [
    serviceFacet,
    totalCustomers,
    totalVehicles,
    todaysAppointments,
    lowStockParts,
    recentAppointments,
    recentlyCompleted,
    latestPayments,
    newCustomers,
    upcomingReminders,
  ] = await Promise.all([
    ServiceRecord.aggregate([
      ...(dateMatch ? [{ $match: dateMatch }] : []),
      {
        $facet: {
          revenueStats: [
            { $match: { 'invoice.isGenerated': true } },
            {
              $group: {
                _id: null,
                totalRevenue: { $sum: '$invoice.grandTotal' },
                totalCollected: { $sum: '$invoice.amountPaid' },
                pendingPayments: { $sum: '$invoice.balanceAmount' },
                invoicedCount: { $sum: 1 },
              },
            },
          ],
          activeJobs: [
            { $match: { serviceStatus: { $nin: ['Completed', 'Delivered'] } } },
            { $count: 'count' },
          ],
          completedThisMonth: [
            {
              $match: {
                serviceStatus: { $in: ['Completed', 'Delivered'] },
                updatedAt: { $gte: monthStart },
              },
            },
            { $count: 'count' },
          ],
        },
      },
    ]),
    User.countDocuments({ role: 'customer' }),
    Vehicle.countDocuments({}),
    Appointment.countDocuments({
      preferredDate: { $gte: todayStart, $lte: todayEnd },
      status: { $nin: ['Rejected', 'Cancelled'] },
    }),
    SparePart.find({ $expr: { $lte: ['$availableQuantity', '$minimumStockLevel'] } })
      .sort({ availableQuantity: 1 })
      .limit(8),
    Appointment.find({})
      .populate('customerId', 'name')
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ createdAt: -1 })
      .limit(5),
    ServiceRecord.find({ serviceStatus: { $in: ['Completed', 'Delivered'] } })
      .populate('customerId', 'name')
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ updatedAt: -1 })
      .limit(5),
    Payment.find({ type: 'Payment' })
      .populate('customerId', 'name')
      .sort({ paymentDate: -1 })
      .limit(5),
    User.find({ role: 'customer' }).sort({ createdAt: -1 }).limit(5),
    MaintenanceReminder.find({ status: 'Active' })
      .populate('customerId', 'name phone')
      .populate('vehicleId', 'registrationNumber make model')
      .sort({ createdAt: -1 })
      .limit(6),
  ]);

  const facetResult = serviceFacet[0] || {};
  const rev = facetResult.revenueStats?.[0] || {
    totalRevenue: 0,
    totalCollected: 0,
    pendingPayments: 0,
    invoicedCount: 0,
  };

  res.json({
    success: true,
    data: {
      kpis: {
        totalRevenue: Math.round(rev.totalRevenue * 100) / 100,
        totalCollected: Math.round(rev.totalCollected * 100) / 100,
        pendingPayments: Math.round(rev.pendingPayments * 100) / 100,
        totalCustomers,
        totalVehicles,
        activeJobCards: facetResult.activeJobs?.[0]?.count || 0,
        completedThisMonth: facetResult.completedThisMonth?.[0]?.count || 0,
        todaysAppointments,
        lowStockCount: lowStockParts.length,
      },
      recentActivity: {
        recentAppointments,
        recentlyCompleted,
        latestPayments,
        newCustomers,
        lowStockParts,
        upcomingReminders,
      },
    },
  });
});

// GET /api/reports/monthly-revenue
const getMonthlyRevenue = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '' } = req.query;
  const match = { 'invoice.isGenerated': true };
  if (startDate || endDate) {
    match['invoice.invoiceDate'] = {};
    if (startDate) match['invoice.invoiceDate'].$gte = dayjs(startDate).startOf('day').toDate();
    if (endDate) match['invoice.invoiceDate'].$lte = dayjs(endDate).endOf('day').toDate();
  }

  const [monthly, byCategory] = await Promise.all([
    ServiceRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: { $ifNull: ['$invoice.invoiceDate', '$checkInDate'] } },
          },
          billedRevenue: { $sum: '$invoice.grandTotal' },
          collectedRevenue: { $sum: '$invoice.amountPaid' },
          labourRevenue: { $sum: '$invoice.labourTotal' },
          partsRevenue: { $sum: '$invoice.partsTotal' },
          jobCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          month: '$_id',
          billedRevenue: { $round: ['$billedRevenue', 2] },
          collectedRevenue: { $round: ['$collectedRevenue', 2] },
          labourRevenue: { $round: ['$labourRevenue', 2] },
          partsRevenue: { $round: ['$partsRevenue', 2] },
          jobCount: 1,
        },
      },
    ]),
    ServiceRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$serviceCategory',
          revenue: { $sum: '$invoice.grandTotal' },
          count: { $sum: 1 },
          avgTicket: { $avg: '$invoice.grandTotal' },
        },
      },
      { $sort: { revenue: -1 } },
      {
        $project: {
          _id: 0,
          category: '$_id',
          revenue: { $round: ['$revenue', 2] },
          count: 1,
          avgTicket: { $round: ['$avgTicket', 2] },
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      monthly,
      byCategory,
    },
  });
});

// GET /api/reports/service-volume
const getServiceVolume = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '' } = req.query;
  const match = buildDateMatch('checkInDate', startDate, endDate) || {};

  const [monthlyVolume, dailyVolume] = await Promise.all([
    ServiceRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$checkInDate' } },
          totalServices: { $sum: 1 },
          completedServices: {
            $sum: {
              $cond: [{ $in: ['$serviceStatus', ['Completed', 'Delivered']] }, 1, 0],
            },
          },
          activeServices: {
            $sum: {
              $cond: [{ $not: [{ $in: ['$serviceStatus', ['Completed', 'Delivered']] }] }, 1, 0],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          month: '$_id',
          totalServices: 1,
          completedServices: 1,
          activeServices: 1,
        },
      },
    ]),
    ServiceRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$checkInDate' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 14 },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          count: 1,
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      monthly: monthlyVolume,
      daily: dailyVolume,
    },
  });
});

// GET /api/reports/top-parts
const getTopParts = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '', limit = 10 } = req.query;
  const match = buildDateMatch('checkInDate', startDate, endDate) || {};
  const limitNum = Math.min(30, Math.max(1, parseInt(limit, 10) || 10));

  const pipeline = [
    ...(Object.keys(match).length ? [{ $match: match }] : []),
    { $unwind: '$partsUsed' },
    {
      $group: {
        _id: '$partsUsed.partCode',
        partName: { $first: '$partsUsed.partName' },
        totalQuantity: { $sum: '$partsUsed.quantity' },
        totalRevenue: { $sum: '$partsUsed.totalPrice' },
        usageCount: { $sum: 1 },
      },
    },
    { $sort: { totalQuantity: -1, totalRevenue: -1 } },
    { $limit: limitNum },
    {
      $lookup: {
        from: 'spareparts',
        localField: '_id',
        foreignField: 'partCode',
        as: 'inventoryInfo',
      },
    },
    {
      $unwind: {
        path: '$inventoryInfo',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 0,
        partCode: '$_id',
        partName: 1,
        category: { $ifNull: ['$inventoryInfo.category', 'General'] },
        currentStock: { $ifNull: ['$inventoryInfo.availableQuantity', 0] },
        totalQuantity: 1,
        totalRevenue: { $round: ['$totalRevenue', 2] },
        usageCount: 1,
      },
    },
  ];

  const data = await ServiceRecord.aggregate(pipeline);
  res.json({ success: true, data });
});

// GET /api/reports/job-status
const getJobStatusDistribution = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '' } = req.query;
  const match = buildDateMatch('checkInDate', startDate, endDate) || {};

  const data = await ServiceRecord.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$serviceStatus',
        count: { $sum: 1 },
      },
    },
    { $sort: { count: -1 } },
    {
      $project: {
        _id: 0,
        status: '$_id',
        count: 1,
      },
    },
  ]);

  res.json({ success: true, data });
});

// GET /api/reports/payment-status
const getPaymentStatusDistribution = asyncHandler(async (req, res) => {
  const [invoiceStatuses, methodBreakdown] = await Promise.all([
    ServiceRecord.aggregate([
      { $match: { 'invoice.isGenerated': true } },
      {
        $group: {
          _id: '$invoice.paymentStatus',
          count: { $sum: 1 },
          totalAmount: { $sum: '$invoice.grandTotal' },
          balanceAmount: { $sum: '$invoice.balanceAmount' },
        },
      },
      {
        $project: {
          _id: 0,
          status: '$_id',
          count: 1,
          totalAmount: { $round: ['$totalAmount', 2] },
          balanceAmount: { $round: ['$balanceAmount', 2] },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { type: 'Payment', paymentStatus: 'Completed' } },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          totalCollected: { $sum: '$amount' },
        },
      },
      { $sort: { totalCollected: -1 } },
      {
        $project: {
          _id: 0,
          method: '$_id',
          count: 1,
          totalCollected: { $round: ['$totalCollected', 2] },
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      statuses: invoiceStatuses,
      byMethod: methodBreakdown,
    },
  });
});

// GET /api/reports/mechanic-performance
const getMechanicPerformance = asyncHandler(async (req, res) => {
  const data = await ServiceRecord.aggregate([
    {
      $group: {
        _id: '$mechanicName',
        totalJobs: { $sum: 1 },
        completedJobs: {
          $sum: {
            $cond: [{ $in: ['$serviceStatus', ['Completed', 'Delivered']] }, 1, 0],
          },
        },
        totalTasks: { $sum: { $size: '$tasks' } },
        totalRevenue: { $sum: { $ifNull: ['$invoice.grandTotal', 0] } },
        avgLabourPerJob: { $avg: { $ifNull: ['$invoice.labourTotal', 0] } },
      },
    },
    { $sort: { completedJobs: -1, totalRevenue: -1 } },
    {
      $project: {
        _id: 0,
        mechanicName: '$_id',
        totalJobs: 1,
        completedJobs: 1,
        totalTasks: 1,
        totalRevenue: { $round: ['$totalRevenue', 2] },
        avgLabourPerJob: { $round: ['$avgLabourPerJob', 2] },
      },
    },
  ]);

  res.json({ success: true, data });
});

// GET /api/reports/inventory
const getInventoryReport = asyncHandler(async (req, res) => {
  const [valuationByCategory, lowStockItems, consumptionSummary] = await Promise.all([
    SparePart.aggregate([
      {
        $group: {
          _id: '$category',
          skuCount: { $sum: 1 },
          totalUnits: { $sum: '$availableQuantity' },
          purchaseValue: { $sum: { $multiply: ['$availableQuantity', '$purchasePrice'] } },
          retailValue: { $sum: { $multiply: ['$availableQuantity', '$sellingPrice'] } },
        },
      },
      { $sort: { retailValue: -1 } },
      {
        $project: {
          _id: 0,
          category: '$_id',
          skuCount: 1,
          totalUnits: 1,
          purchaseValue: { $round: ['$purchaseValue', 2] },
          retailValue: { $round: ['$retailValue', 2] },
        },
      },
    ]),
    SparePart.find({ $expr: { $lte: ['$availableQuantity', '$minimumStockLevel'] } }).sort({
      availableQuantity: 1,
    }),
    InventoryTransaction.aggregate([
      {
        $group: {
          _id: '$transactionType',
          transactions: { $sum: 1 },
          totalUnits: { $sum: '$quantity' },
        },
      },
      {
        $project: {
          _id: 0,
          transactionType: '$_id',
          transactions: 1,
          totalUnits: 1,
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      valuationByCategory,
      lowStockItems,
      consumptionSummary,
    },
  });
});

// GET /api/reports/nosql-demo (College NoSQL DBMS Exhibition Live Query & Aggregation Runner)
const getNoSqlDemonstrations = asyncHandler(async (req, res) => {
  const now = new Date();
  const fifteenDaysOut = dayjs(now).add(15, 'day').endOf('day').toDate();

  // 8 Required Aggregation Pipelines
  const p1TotalRevenue = [
    { $match: { 'invoice.isGenerated': true } },
    {
      $group: {
        _id: null,
        totalBilledRevenue: { $sum: '$invoice.grandTotal' },
        totalCollected: { $sum: '$invoice.amountPaid' },
        outstandingBalance: { $sum: '$invoice.balanceAmount' },
        averageBillValue: { $avg: '$invoice.grandTotal' },
        invoiceCount: { $count: {} },
      },
    },
    { $project: { _id: 0 } },
  ];

  const p2MonthlyRevenue = [
    { $match: { 'invoice.isGenerated': true } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$invoice.invoiceDate' } },
        revenue: { $sum: '$invoice.grandTotal' },
        collected: { $sum: '$invoice.amountPaid' },
        services: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];

  const p3TopParts = [
    { $unwind: '$partsUsed' },
    {
      $group: {
        _id: '$partsUsed.partCode',
        partName: { $first: '$partsUsed.partName' },
        unitsConsumed: { $sum: '$partsUsed.quantity' },
        salesValue: { $sum: '$partsUsed.totalPrice' },
      },
    },
    { $sort: { unitsConsumed: -1 } },
    { $limit: 5 },
  ];

  const p4CustomerSpend = [
    { $match: { 'invoice.isGenerated': true } },
    {
      $group: {
        _id: '$customerId',
        servicesCount: { $sum: 1 },
        totalExpenditure: { $sum: '$invoice.grandTotal' },
        amountPaid: { $sum: '$invoice.amountPaid' },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'customer',
      },
    },
    { $unwind: '$customer' },
    {
      $project: {
        _id: 0,
        customerName: '$customer.name',
        email: '$customer.email',
        servicesCount: 1,
        totalExpenditure: { $round: ['$totalExpenditure', 2] },
        amountPaid: { $round: ['$amountPaid', 2] },
      },
    },
    { $sort: { totalExpenditure: -1 } },
  ];

  const p5StatusDist = [
    { $group: { _id: '$serviceStatus', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $project: { _id: 0, serviceStatus: '$_id', count: 1 } },
  ];

  const p6MechanicPerf = [
    {
      $group: {
        _id: '$mechanicName',
        jobsHandled: { $sum: 1 },
        completedJobs: {
          $sum: { $cond: [{ $in: ['$serviceStatus', ['Completed', 'Delivered']] }, 1, 0] },
        },
        avgLabourCost: { $avg: { $ifNull: ['$invoice.labourTotal', 0] } },
      },
    },
    { $sort: { completedJobs: -1 } },
  ];

  const p7InventoryConsumption = [
    { $match: { transactionType: 'Stock Out' } },
    {
      $group: {
        _id: '$partCode',
        partName: { $first: '$partName' },
        totalOutUnits: { $sum: '$quantity' },
        txCount: { $sum: 1 },
      },
    },
    { $sort: { totalOutUnits: -1 } },
    { $limit: 8 },
  ];

  const p8PaymentCollection = [
    { $match: { type: 'Payment', paymentStatus: 'Completed' } },
    {
      $group: {
        _id: '$paymentMethod',
        transactions: { $sum: 1 },
        collectedAmount: { $sum: '$amount' },
      },
    },
    { $sort: { collectedAmount: -1 } },
  ];

  // Advanced MongoDB Queries ($or, $expr, $lte, nested arrays)
  const qUpcomingMaintenance = {
    $or: [
      { nextServiceDueDate: { $lte: fifteenDaysOut } },
      {
        $expr: {
          $lte: [{ $subtract: ['$nextServiceDueOdometer', '$currentOdometer'] }, 500],
        },
      },
    ],
  };

  const qLowStockExpr = {
    $expr: { $lte: ['$availableQuantity', '$minimumStockLevel'] },
  };

  const qUnpaidInvoices = {
    'invoice.isGenerated': true,
    'invoice.paymentStatus': { $in: ['Unpaid', 'Partial'] },
  };

  const [
    r1,
    r2,
    r3,
    r4,
    r5,
    r6,
    r7,
    r8,
    upcomingVehRes,
    lowStockRes,
    unpaidInvRes,
    sampleEmbeddedRecord,
  ] = await Promise.all([
    ServiceRecord.aggregate(p1TotalRevenue),
    ServiceRecord.aggregate(p2MonthlyRevenue),
    ServiceRecord.aggregate(p3TopParts),
    ServiceRecord.aggregate(p4CustomerSpend),
    ServiceRecord.aggregate(p5StatusDist),
    ServiceRecord.aggregate(p6MechanicPerf),
    InventoryTransaction.aggregate(p7InventoryConsumption),
    Payment.aggregate(p8PaymentCollection),
    Vehicle.find(qUpcomingMaintenance).select('registrationNumber make model currentOdometer nextServiceDueOdometer nextServiceDueDate').lean(),
    SparePart.find(qLowStockExpr).select('partCode partName availableQuantity minimumStockLevel').lean(),
    ServiceRecord.find(qUnpaidInvoices).select('jobCardNumber invoice.invoiceNumber invoice.grandTotal invoice.balanceAmount invoice.paymentStatus').lean(),
    ServiceRecord.findOne({ 'tasks.0': { $exists: true }, 'partsUsed.0': { $exists: true } })
      .select('jobCardNumber serviceStatus tasks partsUsed invoice')
      .lean(),
  ]);

  res.json({
    success: true,
    data: {
      aggregations: [
        {
          id: 'agg-total-revenue',
          title: '1. Total Workshop Revenue & Collection',
          collection: 'serviceRecords',
          operators: ['$match', '$group', '$sum', '$avg', '$count', '$project'],
          explanation: 'Aggregates all generated embedded invoices to compute total billed revenue, collected cash, pending receivables, and average bill size.',
          pipeline: p1TotalRevenue,
          result: r1,
        },
        {
          id: 'agg-monthly-revenue',
          title: '2. Monthly Service Revenue Trend',
          collection: 'serviceRecords',
          operators: ['$match', '$group', '$dateToString', '$sum', '$sort'],
          explanation: 'Formats invoice dates into YYYY-MM buckets using $dateToString and computes monthly billed vs collected totals.',
          pipeline: p2MonthlyRevenue,
          result: r2,
        },
        {
          id: 'agg-top-parts',
          title: '3. Most Frequently Used Spare Parts',
          collection: 'serviceRecords',
          operators: ['$unwind', '$group', '$sum', '$sort', '$limit'],
          explanation: 'Flattens the embedded partsUsed subdocument array inside serviceRecords with $unwind and ranks parts by units consumed.',
          pipeline: p3TopParts,
          result: r3,
        },
        {
          id: 'agg-customer-expenditure',
          title: '4. Customer Service Expenditure ($lookup Join)',
          collection: 'serviceRecords + users',
          operators: ['$match', '$group', '$lookup', '$unwind', '$project', '$sort'],
          explanation: 'Joins aggregated serviceRecords per customerId with the users collection using $lookup to rank customers by lifetime expenditure.',
          pipeline: p4CustomerSpend,
          result: r4,
        },
        {
          id: 'agg-status-dist',
          title: '5. Service Job Card Status Distribution',
          collection: 'serviceRecords',
          operators: ['$group', '$sum', '$sort', '$project'],
          explanation: 'Groups all job cards by workflow state (Booked, Inspection, In Progress, Completed, Delivered).',
          pipeline: p5StatusDist,
          result: r5,
        },
        {
          id: 'agg-mechanic-perf',
          title: '6. Mechanic Performance & Output',
          collection: 'serviceRecords',
          operators: ['$group', '$sum', '$cond', '$avg', '$sort'],
          explanation: 'Evaluates mechanic productivity by counting total assigned vs completed jobs and average labour revenue per job card.',
          pipeline: p6MechanicPerf,
          result: r6,
        },
        {
          id: 'agg-inventory-consumption',
          title: '7. Spare Parts Stock-Out Consumption',
          collection: 'inventorytransactions',
          operators: ['$match', '$group', '$sum', '$sort', '$limit'],
          explanation: 'Summarizes Stock Out transactions across the inventory audit trail.',
          pipeline: p7InventoryConsumption,
          result: r7,
        },
        {
          id: 'agg-payment-collection',
          title: '8. Payment Collection by Method',
          collection: 'payments',
          operators: ['$match', '$group', '$sum', '$sort'],
          explanation: 'Aggregates completed payments across UPI, Card, Cash, and Bank Transfer channels.',
          pipeline: p8PaymentCollection,
          result: r8,
        },
      ],
      advancedQueries: [
        {
          id: 'query-maintenance-or-expr',
          title: 'Upcoming Maintenance via $or, $lte & $expr',
          collection: 'vehicles',
          explanation: 'Identifies vehicles due within 15 days OR within 500 km of nextServiceDueOdometer using $expr field arithmetic ($subtract).',
          query: qUpcomingMaintenance,
          result: upcomingVehRes,
        },
        {
          id: 'query-low-stock-expr',
          title: 'Low-Stock Inventory Comparison ($expr)',
          collection: 'spareparts',
          explanation: 'Compares two fields on the same document (availableQuantity <= minimumStockLevel) using $expr.',
          query: qLowStockExpr,
          result: lowStockRes,
        },
        {
          id: 'query-unpaid-invoices',
          title: 'Unpaid & Partially Paid Embedded Invoices',
          collection: 'serviceRecords',
          explanation: 'Uses dot-notation indexed query on embedded invoice subdocuments.',
          query: qUnpaidInvoices,
          result: unpaidInvRes,
        },
      ],
      embeddedDocumentDemo: {
        title: 'Embedded Subdocuments & Atomic Array Operators ($push, $pull, $, arrayFilters)',
        operations: [
          {
            operator: '$push',
            endpoint: 'POST /api/service-records/:id/tasks',
            snippet: 'ServiceRecord.findByIdAndUpdate(id, { $push: { tasks: newTask } }, { new: true })',
          },
          {
            operator: 'Positional $',
            endpoint: 'PUT /api/service-records/:id/tasks/:taskId',
            snippet: "ServiceRecord.findOneAndUpdate({ _id: id, 'tasks._id': taskId }, { $set: { 'tasks.$.taskStatus': 'Done' } })",
          },
          {
            operator: '$pull',
            endpoint: 'DELETE /api/service-records/:id/tasks/:taskId',
            snippet: 'ServiceRecord.findOneAndUpdate({ _id: id }, { $pull: { tasks: { _id: taskId } } })',
          },
          {
            operator: 'arrayFilters + Transaction',
            endpoint: 'PUT /api/service-records/:id/parts/:partId',
            snippet: "ServiceRecord.updateOne({ _id: id }, { $set: { 'partsUsed.$[elem].quantity': qty } }, { arrayFilters: [{ 'elem._id': partId }], session })",
          },
        ],
        sampleDocument: sampleEmbeddedRecord,
      },
    },
  });
});

module.exports = {
  getOverview,
  getMonthlyRevenue,
  getServiceVolume,
  getTopParts,
  getJobStatusDistribution,
  getPaymentStatusDistribution,
  getMechanicPerformance,
  getInventoryReport,
  getNoSqlDemonstrations,
};
