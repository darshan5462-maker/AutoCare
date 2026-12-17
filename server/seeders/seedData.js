const dayjs = require('dayjs');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Appointment = require('../models/Appointment');
const ServiceRecord = require('../models/ServiceRecord');
const SparePart = require('../models/SparePart');
const InventoryTransaction = require('../models/InventoryTransaction');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const MaintenanceReminder = require('../models/MaintenanceReminder');
const AuditLog = require('../models/AuditLog');
const Counter = require('../models/Counter');
const { calculateInvoiceTotals } = require('../utils/calculations');
const { syncMaintenanceReminders } = require('../services/maintenanceService');

async function seedDatabase({ silent = false } = {}) {
  const now = new Date();
  const year = now.getFullYear();

  await Promise.all([
    User.deleteMany({}),
    Vehicle.deleteMany({}),
    Appointment.deleteMany({}),
    ServiceRecord.deleteMany({}),
    SparePart.deleteMany({}),
    InventoryTransaction.deleteMany({}),
    Payment.deleteMany({}),
    Notification.deleteMany({}),
    MaintenanceReminder.deleteMany({}),
    AuditLog.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  const staffPasswordHash = await User.hashPassword('Staff@123');
  const customerPasswordHash = await User.hashPassword('Customer@123');

  // 1. Users: 2 Staff + 4 Customers
  const users = await User.insertMany([
    {
      name: 'Vikram Deshmukh',
      email: 'staff@autocare.in',
      phone: '+91 98201 11223',
      passwordHash: staffPasswordHash,
      role: 'staff',
      designation: 'Workshop Manager',
      address: 'Plot 42, MIDC Automotive Hub',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411018',
    },
    {
      name: 'Suresh Nair',
      email: 'advisor@autocare.in',
      phone: '+91 98201 44556',
      passwordHash: staffPasswordHash,
      role: 'staff',
      designation: 'Senior Service Advisor',
      address: 'Sector 7, Pimpri Workshop Annexe',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411018',
    },
    {
      name: 'Rahul Sharma',
      email: 'rahul@autocare.in',
      phone: '+91 98765 43210',
      passwordHash: customerPasswordHash,
      role: 'customer',
      address: '14B, Baner Road, Near Balewadi High Street',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411045',
    },
    {
      name: 'Priya Patel',
      email: 'priya@autocare.in',
      phone: '+91 98980 22334',
      passwordHash: customerPasswordHash,
      role: 'customer',
      address: '302, Koregaon Park Enclave',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411001',
    },
    {
      name: 'Arjun Verma',
      email: 'arjun@autocare.in',
      phone: '+91 98111 77889',
      passwordHash: customerPasswordHash,
      role: 'customer',
      address: '78, Indiranagar 100ft Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560038',
    },
    {
      name: 'Sneha Kulkarni',
      email: 'sneha@autocare.in',
      phone: '+91 97654 88990',
      passwordHash: customerPasswordHash,
      role: 'customer',
      address: '21, Kothrud Residency',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411038',
    },
  ]);

  const [staffLead, staffAdvisor, rahul, priya, arjun, sneha] = users;

  // 2. Vehicles: 6 Vehicles across Hatchback, Sedan, SUV, Motorcycle
  const vehicles = await Vehicle.insertMany([
    {
      customerId: rahul._id,
      registrationNumber: 'MH12AB4521',
      make: 'Maruti Suzuki',
      model: 'Swift ZXi+',
      manufacturingYear: 2022,
      vehicleType: 'Hatchback',
      fuelType: 'Petrol',
      colour: 'Pearl Arctic White',
      vinNumber: 'MA3EJKD1S00452198',
      engineNumber: 'K12MN8821045',
      currentOdometer: 29680,
      lastServiceDate: dayjs(now).subtract(5, 'month').toDate(),
      nextServiceDueDate: dayjs(now).add(8, 'day').toDate(), // Upcoming Date Alert (<= 15 days)
      nextServiceDueOdometer: 30000, // Upcoming Odometer Alert (320 km left <= 500)
      insuranceExpiryDate: dayjs(now).add(10, 'day').toDate(), // Insurance Expiry Alert
    },
    {
      customerId: rahul._id,
      registrationNumber: 'MH14CD7890',
      make: 'Royal Enfield',
      model: 'Classic 350',
      manufacturingYear: 2023,
      vehicleType: 'Motorcycle',
      fuelType: 'Petrol',
      colour: 'Signals Marsh Grey',
      vinNumber: 'ME3J3A5FMP2007890',
      engineNumber: 'J3A5FM998120',
      currentOdometer: 12450,
      lastServiceDate: dayjs(now).subtract(2, 'month').toDate(),
      nextServiceDueDate: dayjs(now).add(4, 'month').toDate(),
      nextServiceDueOdometer: 16000,
      insuranceExpiryDate: dayjs(now).add(8, 'month').toDate(),
    },
    {
      customerId: priya._id,
      registrationNumber: 'MH02JK9011',
      make: 'Hyundai',
      model: 'Creta SX(O)',
      manufacturingYear: 2021,
      vehicleType: 'SUV',
      fuelType: 'Diesel',
      colour: 'Titan Grey',
      vinNumber: 'MALPC813MM019011',
      engineNumber: 'D4FA9982341',
      currentOdometer: 50420,
      lastServiceDate: dayjs(now).subtract(7, 'month').toDate(),
      nextServiceDueDate: dayjs(now).subtract(10, 'day').toDate(), // Overdue by Date
      nextServiceDueOdometer: 50000, // Overdue by Odometer
      insuranceExpiryDate: dayjs(now).add(5, 'month').toDate(),
    },
    {
      customerId: priya._id,
      registrationNumber: 'MH12XY3318',
      make: 'Honda',
      model: 'City ZX CVT',
      manufacturingYear: 2023,
      vehicleType: 'Sedan',
      fuelType: 'Petrol',
      colour: 'Radiant Red Metallic',
      vinNumber: 'MAKGM667KN403318',
      engineNumber: 'L15Z1902214',
      currentOdometer: 18200,
      lastServiceDate: dayjs(now).subtract(1, 'month').toDate(),
      nextServiceDueDate: dayjs(now).add(5, 'month').toDate(),
      nextServiceDueOdometer: 28000,
      insuranceExpiryDate: dayjs(now).add(9, 'month').toDate(),
    },
    {
      customerId: arjun._id,
      registrationNumber: 'KA01EF2345',
      make: 'Tata',
      model: 'Nexon EV Max',
      manufacturingYear: 2023,
      vehicleType: 'SUV',
      fuelType: 'Electric',
      colour: 'Intensi Teal',
      vinNumber: 'MAT627125NPK02345',
      engineNumber: 'EVPMSM339102',
      currentOdometer: 24750,
      lastServiceDate: dayjs(now).subtract(5, 'month').toDate(),
      nextServiceDueDate: dayjs(now).add(12, 'day').toDate(), // Upcoming Date Alert
      nextServiceDueOdometer: 25000, // Upcoming Odometer Alert (250 km left)
      insuranceExpiryDate: dayjs(now).add(6, 'month').toDate(),
    },
    {
      customerId: sneha._id,
      registrationNumber: 'DL04GH6712',
      make: 'Volkswagen',
      model: 'Virtus GT Plus',
      manufacturingYear: 2022,
      vehicleType: 'Sedan',
      fuelType: 'Petrol',
      colour: 'Wild Cherry Red',
      vinNumber: 'MEXA22CW5NT006712',
      engineNumber: 'DAD150TSI6712',
      currentOdometer: 34200,
      lastServiceDate: dayjs(now).subtract(6, 'month').subtract(5, 'day').toDate(),
      nextServiceDueDate: dayjs(now).subtract(5, 'day').toDate(), // Overdue by Date
      nextServiceDueOdometer: 35000,
      insuranceExpiryDate: dayjs(now).add(3, 'month').toDate(),
    },
  ]);

  const [vSwift, vBullet, vCreta, vCity, vNexon, vVirtus] = vehicles;

  // 3. Spare Parts: 22 Realistic Indian Automotive Parts (with some low stock!)
  const spareParts = await SparePart.insertMany([
    {
      partName: 'Castrol EDGE 5W-30 Synthetic Oil (4L)',
      partCode: 'OIL-5W30-4L',
      category: 'Fluids & Lubricants',
      manufacturer: 'Castrol',
      description: 'Full synthetic engine oil for modern petrol & diesel engines',
      purchasePrice: 2250,
      sellingPrice: 2950,
      availableQuantity: 28,
      minimumStockLevel: 8,
      supplierName: 'Western Auto Distributors',
      supplierContact: '+91 98220 33445',
    },
    {
      partName: 'Bosch Spin-On Oil Filter',
      partCode: 'FLT-OIL-B01',
      category: 'Filters',
      manufacturer: 'Bosch',
      description: 'High-efficiency engine oil filter element',
      purchasePrice: 280,
      sellingPrice: 450,
      availableQuantity: 42,
      minimumStockLevel: 10,
      supplierName: 'Bosch Authorized Hub',
      supplierContact: '+91 98220 55667',
    },
    {
      partName: 'Purolator Cabin Air Filter (HEPA)',
      partCode: 'FLT-CAB-P02',
      category: 'Filters',
      manufacturer: 'Purolator',
      description: 'Activated carbon AC cabin air filter',
      purchasePrice: 390,
      sellingPrice: 620,
      availableQuantity: 4, // Low stock!
      minimumStockLevel: 6,
      supplierName: 'Pune Filters Co.',
      supplierContact: '+91 98230 11220',
    },
    {
      partName: 'Mahle Engine Air Filter',
      partCode: 'FLT-AIR-M03',
      category: 'Filters',
      manufacturer: 'Mahle',
      description: 'OEM specification intake air filter',
      purchasePrice: 420,
      sellingPrice: 680,
      availableQuantity: 22,
      minimumStockLevel: 6,
      supplierName: 'Pune Filters Co.',
      supplierContact: '+91 98230 11220',
    },
    {
      partName: 'Brembo Front Ceramic Brake Pads Set',
      partCode: 'BRK-PAD-FR01',
      category: 'Brakes',
      manufacturer: 'Brembo',
      description: 'Low-dust high-friction front disc brake pad kit',
      purchasePrice: 1850,
      sellingPrice: 2650,
      availableQuantity: 14,
      minimumStockLevel: 5,
      supplierName: 'Apex Braking Systems',
      supplierContact: '+91 98901 23456',
    },
    {
      partName: 'TVS Girling Rear Brake Shoe Kit',
      partCode: 'BRK-SHO-RR02',
      category: 'Brakes',
      manufacturer: 'TVS Girling',
      description: 'Rear drum brake shoe assembly',
      purchasePrice: 780,
      sellingPrice: 1180,
      availableQuantity: 3, // Low stock!
      minimumStockLevel: 5,
      supplierName: 'Apex Braking Systems',
      supplierContact: '+91 98901 23456',
    },
    {
      partName: 'Bosch DOT-4 Brake Fluid (500ml)',
      partCode: 'FLD-DOT4-500',
      category: 'Fluids & Lubricants',
      manufacturer: 'Bosch',
      description: 'High boiling point hydraulic brake & clutch fluid',
      purchasePrice: 240,
      sellingPrice: 380,
      availableQuantity: 30,
      minimumStockLevel: 8,
      supplierName: 'Bosch Authorized Hub',
      supplierContact: '+91 98220 55667',
    },
    {
      partName: 'NGK Iridium IX Spark Plug (Set of 4)',
      partCode: 'ENG-SPK-NGK4',
      category: 'Engine',
      manufacturer: 'NGK',
      description: 'Long-life iridium tipped spark plugs',
      purchasePrice: 1400,
      sellingPrice: 2100,
      availableQuantity: 16,
      minimumStockLevel: 5,
      supplierName: 'Western Auto Distributors',
      supplierContact: '+91 98220 33445',
    },
    {
      partName: 'Amaron Flo 12V 45Ah Maintenance-Free Battery',
      partCode: 'ELC-BAT-AM45',
      category: 'Electrical',
      manufacturer: 'Amaron',
      description: 'High cranking power automotive starter battery',
      purchasePrice: 4100,
      sellingPrice: 5250,
      availableQuantity: 2, // Low stock!
      minimumStockLevel: 4,
      supplierName: 'Amara Raja Depot',
      supplierContact: '+91 98221 90876',
    },
    {
      partName: 'Philips X-tremeVision H4 Headlight Bulb Pair',
      partCode: 'ELC-BLB-PHH4',
      category: 'Electrical',
      manufacturer: 'Philips',
      description: 'Halogen 12V 60/55W high-luminance headlamp bulbs',
      purchasePrice: 720,
      sellingPrice: 1100,
      availableQuantity: 19,
      minimumStockLevel: 6,
      supplierName: 'AutoLights India',
      supplierContact: '+91 98233 44112',
    },
    {
      partName: 'Monroe OESpectrum Front Shock Absorber',
      partCode: 'SUS-SHK-MN01',
      category: 'Suspension',
      manufacturer: 'Monroe',
      description: 'Gas-charged front strut assembly',
      purchasePrice: 2450,
      sellingPrice: 3400,
      availableQuantity: 8,
      minimumStockLevel: 4,
      supplierName: 'Chassis Dynamics Pvt Ltd',
      supplierContact: '+91 97650 33221',
    },
    {
      partName: 'TRW Lower Control Arm Ball Joint',
      partCode: 'SUS-ARM-TRW2',
      category: 'Suspension',
      manufacturer: 'TRW',
      description: 'Heavy-duty suspension wishbone ball joint',
      purchasePrice: 1150,
      sellingPrice: 1690,
      availableQuantity: 10,
      minimumStockLevel: 4,
      supplierName: 'Chassis Dynamics Pvt Ltd',
      supplierContact: '+91 97650 33221',
    },
    {
      partName: 'Dupont R134a AC Refrigerant Gas Can (450g)',
      partCode: 'ACC-GAS-134A',
      category: 'AC & Cooling',
      manufacturer: 'Chemours',
      description: 'Pure automotive air conditioning refrigerant refill',
      purchasePrice: 480,
      sellingPrice: 850,
      availableQuantity: 25,
      minimumStockLevel: 8,
      supplierName: 'CoolDrive HVAC',
      supplierContact: '+91 98229 77112',
    },
    {
      partName: 'Behr Radiator Engine Coolant Concentrate (1L)',
      partCode: 'ACC-CLN-BH1L',
      category: 'AC & Cooling',
      manufacturer: 'Behr Hella',
      description: 'OAT long-life anti-freeze radiator coolant',
      purchasePrice: 320,
      sellingPrice: 490,
      availableQuantity: 34,
      minimumStockLevel: 10,
      supplierName: 'CoolDrive HVAC',
      supplierContact: '+91 98229 77112',
    },
    {
      partName: 'Valeo Clutch Plate & Pressure Plate Kit',
      partCode: 'TRN-CLT-VL01',
      category: 'Transmission',
      manufacturer: 'Valeo',
      description: 'Complete manual transmission clutch assembly',
      purchasePrice: 4600,
      sellingPrice: 6200,
      availableQuantity: 6,
      minimumStockLevel: 3,
      supplierName: 'DriveTrain Spares',
      supplierContact: '+91 98225 66001',
    },
    {
      partName: 'Motul 75W-90 Synthetic Gear Oil (1L)',
      partCode: 'TRN-OIL-MT75',
      category: 'Transmission',
      manufacturer: 'Motul',
      description: 'High-performance manual transmission & differential oil',
      purchasePrice: 680,
      sellingPrice: 980,
      availableQuantity: 18,
      minimumStockLevel: 6,
      supplierName: 'Western Auto Distributors',
      supplierContact: '+91 98220 33445',
    },
    {
      partName: 'MRF ZVTV 195/55 R16 Tubeless Tyre',
      partCode: 'TYR-MRF-195',
      category: 'Tyres & Wheels',
      manufacturer: 'MRF',
      description: 'All-season touring radial tubeless passenger tyre',
      purchasePrice: 4400,
      sellingPrice: 5600,
      availableQuantity: 12,
      minimumStockLevel: 4,
      supplierName: 'National Tyre Agency',
      supplierContact: '+91 98228 99001',
    },
    {
      partName: 'Wheel Balancing Adhesive Weight Strip (100g)',
      partCode: 'TYR-BAL-W100',
      category: 'Tyres & Wheels',
      manufacturer: '3M',
      description: 'Precision alloy wheel balancing weights',
      purchasePrice: 90,
      sellingPrice: 180,
      availableQuantity: 55,
      minimumStockLevel: 15,
      supplierName: 'National Tyre Agency',
      supplierContact: '+91 98228 99001',
    },
    {
      partName: 'Bosch Aerotwin Wiper Blade Set (24"/16")',
      partCode: 'BDY-WPR-BS24',
      category: 'Body & Exterior',
      manufacturer: 'Bosch',
      description: 'Frameless flat wiper blades for streak-free wiping',
      purchasePrice: 650,
      sellingPrice: 990,
      availableQuantity: 4, // Low stock!
      minimumStockLevel: 6,
      supplierName: 'Bosch Authorized Hub',
      supplierContact: '+91 98220 55667',
    },
    {
      partName: 'Gates Timing Belt & Tensioner Kit',
      partCode: 'ENG-BLT-GT01',
      category: 'Engine',
      manufacturer: 'Gates',
      description: 'Reinforced EPDM timing belt with pulley kit',
      purchasePrice: 2800,
      sellingPrice: 3900,
      availableQuantity: 7,
      minimumStockLevel: 3,
      supplierName: 'DriveTrain Spares',
      supplierContact: '+91 98225 66001',
    },
    {
      partName: 'Motul 7100 10W-50 4T Motorcycle Oil (1.5L)',
      partCode: 'OIL-4T-MT15',
      category: 'Fluids & Lubricants',
      manufacturer: 'Motul',
      description: 'Ester synthetic oil for 350cc+ cruiser motorcycles',
      purchasePrice: 920,
      sellingPrice: 1320,
      availableQuantity: 15,
      minimumStockLevel: 5,
      supplierName: 'Western Auto Distributors',
      supplierContact: '+91 98220 33445',
    },
    {
      partName: 'Exide Xplore 12V 8Ah Motorcycle Battery',
      partCode: 'ELC-BAT-EX8A',
      category: 'Electrical',
      manufacturer: 'Exide',
      description: 'VRLA zero-maintenance two-wheeler battery',
      purchasePrice: 1450,
      sellingPrice: 1950,
      availableQuantity: 9,
      minimumStockLevel: 4,
      supplierName: 'Amara Raja Depot',
      supplierContact: '+91 98221 90876',
    },
  ]);

  const partMap = Object.fromEntries(spareParts.map((p) => [p.partCode, p]));

  // Initial Stock-In transactions
  await InventoryTransaction.insertMany(
    spareParts.map((part) => ({
      sparePartId: part._id,
      partName: part.partName,
      partCode: part.partCode,
      transactionType: 'Stock In',
      quantity: part.availableQuantity,
      previousQuantity: 0,
      newQuantity: part.availableQuantity,
      unitCost: part.purchasePrice,
      notes: 'Opening warehouse inventory stock',
      performedBy: staffLead._id,
      createdAt: dayjs(now).subtract(4, 'month').toDate(),
    }))
  );

  // 4. Appointments: 12 Appointments across all statuses
  const appointments = await Appointment.insertMany([
    {
      customerId: rahul._id,
      vehicleId: vSwift._id,
      appointmentNumber: `APT-${year}-0001`,
      preferredDate: dayjs(now).subtract(110, 'day').toDate(),
      preferredTime: '10:00 AM',
      serviceCategory: 'General Service',
      currentOdometer: 22100,
      complaintDescription: 'Periodic 20,000 km general service and oil change',
      assignedStaff: staffAdvisor._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: priya._id,
      vehicleId: vCreta._id,
      appointmentNumber: `APT-${year}-0002`,
      preferredDate: dayjs(now).subtract(85, 'day').toDate(),
      preferredTime: '11:30 AM',
      serviceCategory: 'Brake Service',
      currentOdometer: 42150,
      complaintDescription: 'Squeaking noise from front brakes during highway braking',
      assignedStaff: staffLead._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: arjun._id,
      vehicleId: vNexon._id,
      appointmentNumber: `APT-${year}-0003`,
      preferredDate: dayjs(now).subtract(62, 'day').toDate(),
      preferredTime: '02:00 PM',
      serviceCategory: 'AC Repair',
      currentOdometer: 19400,
      complaintDescription: 'AC cooling efficiency dropped in afternoon traffic',
      assignedStaff: staffAdvisor._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: sneha._id,
      vehicleId: vVirtus._id,
      appointmentNumber: `APT-${year}-0004`,
      preferredDate: dayjs(now).subtract(40, 'day').toDate(),
      preferredTime: '09:30 AM',
      serviceCategory: 'Wheel Alignment',
      currentOdometer: 29800,
      complaintDescription: 'Steering pulling slightly left above 80 km/h',
      assignedStaff: staffLead._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: rahul._id,
      vehicleId: vBullet._id,
      appointmentNumber: `APT-${year}-0005`,
      preferredDate: dayjs(now).subtract(20, 'day').toDate(),
      preferredTime: '04:00 PM',
      serviceCategory: 'Oil Change',
      currentOdometer: 11200,
      complaintDescription: 'Engine oil & chain lubrication service before weekend ride',
      assignedStaff: staffAdvisor._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: priya._id,
      vehicleId: vCity._id,
      appointmentNumber: `APT-${year}-0006`,
      preferredDate: dayjs(now).subtract(10, 'day').toDate(),
      preferredTime: '10:00 AM',
      serviceCategory: 'Electrical',
      currentOdometer: 17500,
      complaintDescription: 'Weak headlight throw & battery cranking delay in mornings',
      assignedStaff: staffLead._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: sneha._id,
      vehicleId: vVirtus._id,
      appointmentNumber: `APT-${year}-0007`,
      preferredDate: dayjs(now).subtract(3, 'day').toDate(),
      preferredTime: '11:30 AM',
      serviceCategory: 'Engine Diagnostics',
      currentOdometer: 34200,
      complaintDescription: 'Check engine warning light intermittent on cold start',
      assignedStaff: staffAdvisor._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: priya._id,
      vehicleId: vCreta._id,
      appointmentNumber: `APT-${year}-0008`,
      preferredDate: dayjs(now).toDate(),
      preferredTime: '10:00 AM',
      serviceCategory: 'General Service',
      currentOdometer: 50420,
      complaintDescription: '50,000 km major service, suspension check & brake overhaul',
      assignedStaff: staffLead._id,
      status: 'Converted to Job Card',
    },
    {
      customerId: rahul._id,
      vehicleId: vSwift._id,
      appointmentNumber: `APT-${year}-0009`,
      preferredDate: dayjs(now).toDate(),
      preferredTime: '02:00 PM',
      serviceCategory: 'General Service',
      currentOdometer: 29680,
      complaintDescription: '30,000 km periodic service & wiper blade replacement',
      assignedStaff: staffAdvisor._id,
      status: 'Approved',
    },
    {
      customerId: arjun._id,
      vehicleId: vNexon._id,
      appointmentNumber: `APT-${year}-0010`,
      preferredDate: dayjs(now).add(1, 'day').toDate(),
      preferredTime: '09:30 AM',
      serviceCategory: 'Battery & Tyres',
      currentOdometer: 24750,
      complaintDescription: '25,000 km EV health check, tyre rotation and cabin filter change',
      assignedStaff: null,
      status: 'Pending',
    },
    {
      customerId: priya._id,
      vehicleId: vCity._id,
      appointmentNumber: `APT-${year}-0011`,
      preferredDate: dayjs(now).add(2, 'day').toDate(),
      preferredTime: '04:00 PM',
      serviceCategory: 'AC Repair',
      currentOdometer: 18200,
      complaintDescription: 'Mild musty smell from AC vents on startup',
      assignedStaff: staffAdvisor._id,
      status: 'Checked In',
    },
    {
      customerId: sneha._id,
      vehicleId: vVirtus._id,
      appointmentNumber: `APT-${year}-0012`,
      preferredDate: dayjs(now).subtract(14, 'day').toDate(),
      preferredTime: '05:00 PM',
      serviceCategory: 'Bodywork',
      currentOdometer: 33100,
      complaintDescription: 'Minor bumper scuff touch-up (rescheduled by customer)',
      assignedStaff: null,
      status: 'Cancelled',
    },
  ]);

  // Helper to build embedded part snapshot
  const snapPart = (code, quantity) => {
    const p = partMap[code];
    return {
      sparePartId: p._id,
      partName: p.partName,
      partCode: p.partCode,
      quantity,
      unitPrice: p.sellingPrice,
      totalPrice: p.sellingPrice * quantity,
    };
  };

  // Helper to build embedded invoice
  const buildInvoice = (invNum, date, tasks, partsUsed, additionalCharges, discount, amountPaid) => {
    const totals = calculateInvoiceTotals({
      tasks,
      partsUsed,
      additionalCharges,
      discount,
      gstRate: 18,
      amountPaid,
    });
    return {
      invoiceNumber: invNum,
      invoiceDate: date,
      ...totals,
      notes: 'Includes 18% GST as per workshop billing norms.',
      isGenerated: true,
    };
  };

  // 5. Service Records: 10 Realistic Job Cards across 4 months and all statuses
  const jc1Tasks = [
    {
      taskName: 'Full Synthetic Oil & Filter Replacement',
      description: 'Drained old oil, installed Bosch filter and Castrol EDGE 5W-30',
      technicianName: 'Ramesh Pawar',
      labourCost: 850,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(110, 'day').toDate(),
    },
    {
      taskName: '20-Point Periodic Inspection & Fluid Top-up',
      description: 'Checked belts, hoses, coolant and brake fluid levels',
      technicianName: 'Ramesh Pawar',
      labourCost: 650,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(110, 'day').toDate(),
    },
  ];
  const jc1Parts = [snapPart('OIL-5W30-4L', 1), snapPart('FLT-OIL-B01', 1), snapPart('FLT-AIR-M03', 1)];
  const jc1InvTotals = calculateInvoiceTotals({ tasks: jc1Tasks, partsUsed: jc1Parts, additionalCharges: 150, discount: 0, gstRate: 18 });

  const jc2Tasks = [
    {
      taskName: 'Front Brake Pad Replacement & Rotor Skimming',
      description: 'Replaced worn pads with Brembo ceramic kit and cleaned calipers',
      technicianName: 'Manoj Shinde',
      labourCost: 1400,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(85, 'day').toDate(),
    },
    {
      taskName: 'Brake Fluid Flush & Bleeding',
      description: 'Replaced old hydraulic fluid with DOT-4',
      technicianName: 'Manoj Shinde',
      labourCost: 600,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(85, 'day').toDate(),
    },
  ];
  const jc2Parts = [snapPart('BRK-PAD-FR01', 1), snapPart('FLD-DOT4-500', 1)];
  const jc2InvTotals = calculateInvoiceTotals({ tasks: jc2Tasks, partsUsed: jc2Parts, additionalCharges: 0, discount: 200, gstRate: 18 });

  const jc3Tasks = [
    {
      taskName: 'AC Gas Evacuation & R134a Recharge',
      description: 'Vacuum leak test passed, refilled refrigerant and compressor oil',
      technicianName: 'Imran Shaikh',
      labourCost: 1200,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(62, 'day').toDate(),
    },
    {
      taskName: 'Cabin HEPA Filter Replacement & Vent Sanitization',
      description: 'Installed new Purolator cabin filter',
      technicianName: 'Imran Shaikh',
      labourCost: 450,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(62, 'day').toDate(),
    },
  ];
  const jc3Parts = [snapPart('ACC-GAS-134A', 1), snapPart('FLT-CAB-P02', 1)];
  const jc3InvTotals = calculateInvoiceTotals({ tasks: jc3Tasks, partsUsed: jc3Parts, additionalCharges: 0, discount: 0, gstRate: 18 });

  const jc4Tasks = [
    {
      taskName: '3D Computerized Wheel Alignment & Balancing',
      description: 'Corrected camber and toe angles on all four wheels',
      technicianName: 'Ramesh Pawar',
      labourCost: 1100,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(40, 'day').toDate(),
    },
    {
      taskName: 'Front Suspension Inspection & Ball Joint Replacement',
      description: 'Replaced worn lower arm ball joint on front left side',
      technicianName: 'Manoj Shinde',
      labourCost: 1300,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(40, 'day').toDate(),
    },
  ];
  const jc4Parts = [snapPart('SUS-ARM-TRW2', 1), snapPart('TYR-BAL-W100', 2)];
  const jc4InvTotals = calculateInvoiceTotals({ tasks: jc4Tasks, partsUsed: jc4Parts, additionalCharges: 0, discount: 150, gstRate: 18 });

  const jc5Tasks = [
    {
      taskName: 'Motorcycle Oil Service & Chain Tensioning',
      description: 'Changed 4T synthetic oil, cleaned and lubed drive chain',
      technicianName: 'Kiran Jadhav',
      labourCost: 600,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(20, 'day').toDate(),
    },
  ];
  const jc5Parts = [snapPart('OIL-4T-MT15', 1), snapPart('FLT-OIL-B01', 1)];
  const jc5InvTotals = calculateInvoiceTotals({ tasks: jc5Tasks, partsUsed: jc5Parts, additionalCharges: 0, discount: 0, gstRate: 18 });

  const jc6Tasks = [
    {
      taskName: 'Battery Health Test & Replacement',
      description: 'Old battery failed load test; installed new Amaron 45Ah unit',
      technicianName: 'Imran Shaikh',
      labourCost: 500,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(10, 'day').toDate(),
    },
    {
      taskName: 'Headlight Bulb Upgrade & Beam Alignment',
      description: 'Installed Philips X-tremeVision H4 bulbs and calibrated aim',
      technicianName: 'Imran Shaikh',
      labourCost: 450,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(10, 'day').toDate(),
    },
  ];
  const jc6Parts = [snapPart('ELC-BAT-AM45', 1), snapPart('ELC-BLB-PHH4', 1)];
  const jc6InvTotals = calculateInvoiceTotals({ tasks: jc6Tasks, partsUsed: jc6Parts, additionalCharges: 0, discount: 250, gstRate: 18 });

  // Partial payment on JC6 (paid 4000, rest pending)
  const jc6PartialPaid = 4000;

  // Completed but Unpaid (JC7)
  const jc7Tasks = [
    {
      taskName: 'OBD-II Engine Diagnostics & Misfire Scan',
      description: 'Identified fouled spark plugs on cylinder 2 & 3',
      technicianName: 'Ramesh Pawar',
      labourCost: 950,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(3, 'day').toDate(),
    },
    {
      taskName: 'Iridium Spark Plug Replacement & Throttle Cleaning',
      description: 'Replaced full set of 4 NGK Iridium plugs and cleaned throttle body',
      technicianName: 'Ramesh Pawar',
      labourCost: 1150,
      taskStatus: 'Done',
      completionDate: dayjs(now).subtract(2, 'day').toDate(),
    },
  ];
  const jc7Parts = [snapPart('ENG-SPK-NGK4', 1)];

  // Active Job Cards (JC8 In Progress, JC9 Waiting for Parts, JC10 Inspection / Booked)
  const jc8Tasks = [
    {
      taskName: '50,000 km Engine Oil & Filter Change',
      description: 'Synthetic oil drain and filter replacement',
      technicianName: 'Manoj Shinde',
      labourCost: 900,
      taskStatus: 'Done',
      completionDate: now,
    },
    {
      taskName: 'Front Strut Shock Absorber Replacement',
      description: 'Replacing leaking front right Monroe shock absorber',
      technicianName: 'Manoj Shinde',
      labourCost: 1600,
      taskStatus: 'In Progress',
    },
    {
      taskName: 'Timing Belt Inspection & Coolant Flush',
      description: 'Flush radiator and refill Behr OAT coolant',
      technicianName: 'Ramesh Pawar',
      labourCost: 850,
      taskStatus: 'Pending',
    },
  ];
  const jc8Parts = [snapPart('OIL-5W30-4L', 1), snapPart('FLT-OIL-B01', 1), snapPart('SUS-SHK-MN01', 1)];

  const jc9Tasks = [
    {
      taskName: 'Clutch Assembly Tear-Down & Inspection',
      description: 'Pressure plate fingers worn out; awaiting flywheel resurfacing',
      technicianName: 'Ramesh Pawar',
      labourCost: 2800,
      taskStatus: 'In Progress',
    },
    {
      taskName: 'Manual Transmission Gear Oil Replacement',
      description: 'Drain and refill Motul 75W-90 gear oil',
      technicianName: 'Ramesh Pawar',
      labourCost: 500,
      taskStatus: 'Pending',
    },
  ];
  const jc9Parts = [snapPart('TRN-CLT-VL01', 1), snapPart('TRN-OIL-MT75', 1)];

  const jc10Tasks = [
    {
      taskName: 'Initial Walk-Around & Road Test',
      description: 'Baseline noise and suspension check before bay allocation',
      technicianName: 'Kiran Jadhav',
      labourCost: 400,
      taskStatus: 'Pending',
    },
  ];

  const serviceRecords = await ServiceRecord.insertMany([
    {
      jobCardNumber: `JC-${year}-0001`,
      appointmentId: appointments[0]._id,
      customerId: rahul._id,
      vehicleId: vSwift._id,
      serviceCategory: 'General Service',
      assignedStaff: staffAdvisor._id,
      mechanicName: 'Ramesh Pawar',
      checkInDate: dayjs(now).subtract(110, 'day').toDate(),
      odometerAtService: 22100,
      complaintDescription: 'Periodic 20,000 km general service and oil change',
      inspectionNotes: 'Air filter dusty, recommended replacement.',
      estimatedDeliveryDate: dayjs(now).subtract(109, 'day').toDate(),
      actualDeliveryDate: dayjs(now).subtract(110, 'day').toDate(),
      tasks: jc1Tasks,
      partsUsed: jc1Parts,
      invoice: buildInvoice(`INV-${year}-0001`, dayjs(now).subtract(110, 'day').toDate(), jc1Tasks, jc1Parts, 150, 0, jc1InvTotals.grandTotal),
      serviceStatus: 'Delivered',
    },
    {
      jobCardNumber: `JC-${year}-0002`,
      appointmentId: appointments[1]._id,
      customerId: priya._id,
      vehicleId: vCreta._id,
      serviceCategory: 'Brake Service',
      assignedStaff: staffLead._id,
      mechanicName: 'Manoj Shinde',
      checkInDate: dayjs(now).subtract(85, 'day').toDate(),
      odometerAtService: 42150,
      complaintDescription: 'Squeaking noise from front brakes during highway braking',
      inspectionNotes: 'Front pads down to 2mm; brake fluid moisture > 3%.',
      estimatedDeliveryDate: dayjs(now).subtract(84, 'day').toDate(),
      actualDeliveryDate: dayjs(now).subtract(85, 'day').toDate(),
      tasks: jc2Tasks,
      partsUsed: jc2Parts,
      invoice: buildInvoice(`INV-${year}-0002`, dayjs(now).subtract(85, 'day').toDate(), jc2Tasks, jc2Parts, 0, 200, jc2InvTotals.grandTotal),
      serviceStatus: 'Delivered',
    },
    {
      jobCardNumber: `JC-${year}-0003`,
      appointmentId: appointments[2]._id,
      customerId: arjun._id,
      vehicleId: vNexon._id,
      serviceCategory: 'AC Repair',
      assignedStaff: staffAdvisor._id,
      mechanicName: 'Imran Shaikh',
      checkInDate: dayjs(now).subtract(62, 'day').toDate(),
      odometerAtService: 19400,
      complaintDescription: 'AC cooling efficiency dropped in afternoon traffic',
      inspectionNotes: 'Low refrigerant pressure and clogged cabin filter.',
      estimatedDeliveryDate: dayjs(now).subtract(61, 'day').toDate(),
      actualDeliveryDate: dayjs(now).subtract(62, 'day').toDate(),
      tasks: jc3Tasks,
      partsUsed: jc3Parts,
      invoice: buildInvoice(`INV-${year}-0003`, dayjs(now).subtract(62, 'day').toDate(), jc3Tasks, jc3Parts, 0, 0, jc3InvTotals.grandTotal),
      serviceStatus: 'Delivered',
    },
    {
      jobCardNumber: `JC-${year}-0004`,
      appointmentId: appointments[3]._id,
      customerId: sneha._id,
      vehicleId: vVirtus._id,
      serviceCategory: 'Wheel Alignment',
      assignedStaff: staffLead._id,
      mechanicName: 'Ramesh Pawar',
      checkInDate: dayjs(now).subtract(40, 'day').toDate(),
      odometerAtService: 29800,
      complaintDescription: 'Steering pulling slightly left above 80 km/h',
      inspectionNotes: 'Left lower control arm ball joint play detected.',
      estimatedDeliveryDate: dayjs(now).subtract(39, 'day').toDate(),
      actualDeliveryDate: dayjs(now).subtract(40, 'day').toDate(),
      tasks: jc4Tasks,
      partsUsed: jc4Parts,
      invoice: buildInvoice(`INV-${year}-0004`, dayjs(now).subtract(40, 'day').toDate(), jc4Tasks, jc4Parts, 0, 150, jc4InvTotals.grandTotal),
      serviceStatus: 'Delivered',
    },
    {
      jobCardNumber: `JC-${year}-0005`,
      appointmentId: appointments[4]._id,
      customerId: rahul._id,
      vehicleId: vBullet._id,
      serviceCategory: 'Oil Change',
      assignedStaff: staffAdvisor._id,
      mechanicName: 'Kiran Jadhav',
      checkInDate: dayjs(now).subtract(20, 'day').toDate(),
      odometerAtService: 11200,
      complaintDescription: 'Engine oil & chain lubrication service before weekend ride',
      inspectionNotes: 'Chain slack adjusted to 25mm.',
      estimatedDeliveryDate: dayjs(now).subtract(20, 'day').toDate(),
      actualDeliveryDate: dayjs(now).subtract(20, 'day').toDate(),
      tasks: jc5Tasks,
      partsUsed: jc5Parts,
      invoice: buildInvoice(`INV-${year}-0005`, dayjs(now).subtract(20, 'day').toDate(), jc5Tasks, jc5Parts, 0, 0, jc5InvTotals.grandTotal),
      serviceStatus: 'Delivered',
    },
    {
      jobCardNumber: `JC-${year}-0006`,
      appointmentId: appointments[5]._id,
      customerId: priya._id,
      vehicleId: vCity._id,
      serviceCategory: 'Electrical',
      assignedStaff: staffLead._id,
      mechanicName: 'Imran Shaikh',
      checkInDate: dayjs(now).subtract(10, 'day').toDate(),
      odometerAtService: 17500,
      complaintDescription: 'Weak headlight throw & battery cranking delay in mornings',
      inspectionNotes: 'Battery CCA dropped below 60%; replaced under warranty/upgrade.',
      estimatedDeliveryDate: dayjs(now).subtract(9, 'day').toDate(),
      actualDeliveryDate: dayjs(now).subtract(9, 'day').toDate(),
      tasks: jc6Tasks,
      partsUsed: jc6Parts,
      invoice: buildInvoice(`INV-${year}-0006`, dayjs(now).subtract(9, 'day').toDate(), jc6Tasks, jc6Parts, 0, 250, jc6PartialPaid),
      serviceStatus: 'Completed',
    },
    {
      jobCardNumber: `JC-${year}-0007`,
      appointmentId: appointments[6]._id,
      customerId: sneha._id,
      vehicleId: vVirtus._id,
      serviceCategory: 'Engine Diagnostics',
      assignedStaff: staffAdvisor._id,
      mechanicName: 'Ramesh Pawar',
      checkInDate: dayjs(now).subtract(3, 'day').toDate(),
      odometerAtService: 34200,
      complaintDescription: 'Check engine warning light intermittent on cold start',
      inspectionNotes: 'Cleared fault code P0302 after plug replacement. Test drive clean.',
      estimatedDeliveryDate: dayjs(now).subtract(2, 'day').toDate(),
      actualDeliveryDate: null,
      tasks: jc7Tasks,
      partsUsed: jc7Parts,
      invoice: buildInvoice(`INV-${year}-0007`, dayjs(now).subtract(2, 'day').toDate(), jc7Tasks, jc7Parts, 200, 0, 0),
      serviceStatus: 'Completed',
    },
    {
      jobCardNumber: `JC-${year}-0008`,
      appointmentId: appointments[7]._id,
      customerId: priya._id,
      vehicleId: vCreta._id,
      serviceCategory: 'General Service',
      assignedStaff: staffLead._id,
      mechanicName: 'Manoj Shinde',
      checkInDate: dayjs(now).toDate(),
      odometerAtService: 50420,
      complaintDescription: '50,000 km major service, suspension check & brake overhaul',
      inspectionNotes: 'Front right strut weeping oil; customer approved strut replacement.',
      estimatedDeliveryDate: dayjs(now).add(1, 'day').toDate(),
      tasks: jc8Tasks,
      partsUsed: jc8Parts,
      invoice: {},
      serviceStatus: 'In Progress',
    },
    {
      jobCardNumber: `JC-${year}-0009`,
      appointmentId: null,
      customerId: rahul._id,
      vehicleId: vSwift._id,
      serviceCategory: 'Other',
      assignedStaff: staffLead._id,
      mechanicName: 'Ramesh Pawar',
      checkInDate: dayjs(now).subtract(1, 'day').toDate(),
      odometerAtService: 29680,
      complaintDescription: 'Clutch judder in bumper-to-bumper traffic',
      inspectionNotes: 'Flywheel sent for precision machining; awaiting delivery.',
      estimatedDeliveryDate: dayjs(now).add(2, 'day').toDate(),
      tasks: jc9Tasks,
      partsUsed: jc9Parts,
      invoice: {},
      serviceStatus: 'Waiting for Parts',
    },
    {
      jobCardNumber: `JC-${year}-0010`,
      appointmentId: null,
      customerId: arjun._id,
      vehicleId: vNexon._id,
      serviceCategory: 'Battery & Tyres',
      assignedStaff: staffAdvisor._id,
      mechanicName: 'Kiran Jadhav',
      checkInDate: dayjs(now).toDate(),
      odometerAtService: 24750,
      complaintDescription: 'Pre-trip alignment and TPMS sensor calibration check',
      inspectionNotes: 'Vehicle checked in at Bay 3 for initial inspection.',
      estimatedDeliveryDate: dayjs(now).add(1, 'day').toDate(),
      tasks: jc10Tasks,
      partsUsed: [],
      invoice: {},
      serviceStatus: 'Inspection',
    },
  ]);

  // Link converted appointments back to serviceRecords
  for (let i = 0; i < 8; i++) {
    await Appointment.findByIdAndUpdate(appointments[i]._id, {
      convertedJobCardId: serviceRecords[i]._id,
    });
  }

  // Record Stock Out Inventory Transactions for parts consumed in Service Records
  const stockOutTxs = [];
  for (const sr of serviceRecords) {
    for (const part of sr.partsUsed) {
      const sp = partMap[part.partCode];
      stockOutTxs.push({
        sparePartId: sp._id,
        partName: sp.partName,
        partCode: sp.partCode,
        serviceRecordId: sr._id,
        jobCardNumber: sr.jobCardNumber,
        transactionType: 'Stock Out',
        quantity: part.quantity,
        previousQuantity: sp.availableQuantity + part.quantity,
        newQuantity: sp.availableQuantity,
        unitCost: part.unitPrice,
        notes: `Consumed on job card ${sr.jobCardNumber}`,
        performedBy: staffLead._id,
        createdAt: sr.checkInDate,
      });
    }
  }
  await InventoryTransaction.insertMany(stockOutTxs);

  // 6. Payments: Full & Partial Payments
  const paymentSeeds = [
    {
      paymentId: `PAY-${year}-0001`,
      invoiceNumber: `INV-${year}-0001`,
      serviceRecordId: serviceRecords[0]._id,
      customerId: rahul._id,
      amount: jc1InvTotals.grandTotal,
      paymentMethod: 'UPI',
      transactionReference: 'UPI-409128340112',
      paymentDate: dayjs(now).subtract(110, 'day').toDate(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: 'Full payment via GPay UPI',
      recordedBy: staffAdvisor._id,
    },
    {
      paymentId: `PAY-${year}-0002`,
      invoiceNumber: `INV-${year}-0002`,
      serviceRecordId: serviceRecords[1]._id,
      customerId: priya._id,
      amount: jc2InvTotals.grandTotal,
      paymentMethod: 'Card',
      transactionReference: 'POS-HDFC-881204',
      paymentDate: dayjs(now).subtract(85, 'day').toDate(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: 'Paid via Visa credit card at reception',
      recordedBy: staffLead._id,
    },
    {
      paymentId: `PAY-${year}-0003`,
      invoiceNumber: `INV-${year}-0003`,
      serviceRecordId: serviceRecords[2]._id,
      customerId: arjun._id,
      amount: jc3InvTotals.grandTotal,
      paymentMethod: 'Bank Transfer',
      transactionReference: 'IMPS-9910234811',
      paymentDate: dayjs(now).subtract(62, 'day').toDate(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: 'Corporate IMPS settlement',
      recordedBy: staffAdvisor._id,
    },
    {
      paymentId: `PAY-${year}-0004`,
      invoiceNumber: `INV-${year}-0004`,
      serviceRecordId: serviceRecords[3]._id,
      customerId: sneha._id,
      amount: jc4InvTotals.grandTotal,
      paymentMethod: 'UPI',
      transactionReference: 'UPI-512093812245',
      paymentDate: dayjs(now).subtract(40, 'day').toDate(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: 'PhonePe UPI payment',
      recordedBy: staffLead._id,
    },
    {
      paymentId: `PAY-${year}-0005`,
      invoiceNumber: `INV-${year}-0005`,
      serviceRecordId: serviceRecords[4]._id,
      customerId: rahul._id,
      amount: jc5InvTotals.grandTotal,
      paymentMethod: 'Cash',
      transactionReference: null,
      paymentDate: dayjs(now).subtract(20, 'day').toDate(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: 'Cash settled at delivery counter',
      recordedBy: staffAdvisor._id,
    },
    {
      paymentId: `PAY-${year}-0006`,
      invoiceNumber: `INV-${year}-0006`,
      serviceRecordId: serviceRecords[5]._id,
      customerId: priya._id,
      amount: 2500,
      paymentMethod: 'UPI',
      transactionReference: 'UPI-771209451120',
      paymentDate: dayjs(now).subtract(9, 'day').toDate(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: 'Advance installment 1',
      recordedBy: staffLead._id,
    },
    {
      paymentId: `PAY-${year}-0007`,
      invoiceNumber: `INV-${year}-0006`,
      serviceRecordId: serviceRecords[5]._id,
      customerId: priya._id,
      amount: 1500,
      paymentMethod: 'Card',
      transactionReference: 'POS-ICICI-339104',
      paymentDate: dayjs(now).subtract(8, 'day').toDate(),
      paymentStatus: 'Completed',
      type: 'Payment',
      notes: 'Partial installment 2 (balance remains)',
      recordedBy: staffAdvisor._id,
    },
  ];
  await Payment.insertMany(paymentSeeds);

  // 7. Counters sync so future IDs continue seamlessly
  await Counter.insertMany([
    { _id: `APT-${year}`, seq: 12 },
    { _id: `JC-${year}`, seq: 10 },
    { _id: `INV-${year}`, seq: 7 },
    { _id: `PAY-${year}`, seq: 7 },
  ]);

  // 8. Sync Maintenance Reminders & Notifications
  await syncMaintenanceReminders();

  // Add additional realistic workflow notifications
  await Notification.insertMany([
    {
      userId: priya._id,
      vehicleId: vCreta._id,
      type: 'Service Status Updated',
      title: `Job Card JC-${year}-0008 In Progress`,
      message: 'Manoj Shinde has started front strut replacement on MH02JK9011.',
      link: '/customer/services',
      isRead: false,
    },
    {
      userId: sneha._id,
      vehicleId: vVirtus._id,
      type: 'Service Completed',
      title: `Invoice INV-${year}-0007 Ready`,
      message: `Engine diagnostics completed for DL04GH6712. Invoice INV-${year}-0007 is ready for payment.`,
      link: '/customer/invoices',
      isRead: false,
    },
    {
      userId: rahul._id,
      vehicleId: vSwift._id,
      type: 'Appointment Approved',
      title: `Appointment APT-${year}-0009 Approved`,
      message: 'Your 30,000 km periodic service appointment for MH12AB4521 has been approved.',
      link: '/customer/appointments',
      isRead: true,
    },
    {
      userId: staffLead._id,
      type: 'Low Stock',
      title: '4 Spare Parts Below Minimum Stock',
      message: 'Purolator Cabin Filter, TVS Brake Shoe Kit, Amaron 45Ah Battery, and Bosch Wiper Blades need restocking.',
      link: '/staff/inventory',
      isRead: false,
    },
  ]);

  // 9. Sample Audit Logs
  await AuditLog.insertMany([
    {
      userId: staffLead._id,
      userName: staffLead.name,
      userRole: 'staff',
      action: 'SEED_DATABASE',
      entityType: 'System',
      entityId: 'AUTOCARE',
      description: 'Initialized AutoCare demonstration database with sample records.',
    },
    {
      userId: staffAdvisor._id,
      userName: staffAdvisor.name,
      userRole: 'staff',
      action: 'APPOINTMENT_APPROVED',
      entityType: 'Appointment',
      entityId: appointments[8]._id.toString(),
      description: `Approved appointment APT-${year}-0009 for Rahul Sharma (MH12AB4521).`,
    },
    {
      userId: staffLead._id,
      userName: staffLead.name,
      userRole: 'staff',
      action: 'JOB_CARD_CREATED',
      entityType: 'ServiceRecord',
      entityId: serviceRecords[7]._id.toString(),
      description: `Converted APT-${year}-0008 into Job Card JC-${year}-0008 for MH02JK9011.`,
    },
    {
      userId: staffLead._id,
      userName: staffLead.name,
      userRole: 'staff',
      action: 'PAYMENT_RECORDED',
      entityType: 'Payment',
      entityId: paymentSeeds[6].paymentId,
      description: `Recorded partial Card payment of Rs. 1,500 against INV-${year}-0006.`,
    },
  ]);

  if (!silent) {
    console.log('[Seed] AutoCare database seeded successfully!');
    console.log('  Demo Staff:    staff@autocare.in / Staff@123');
    console.log('  Demo Customer: rahul@autocare.in / Customer@123');
  }

  return { users, vehicles, spareParts, appointments, serviceRecords };
}

module.exports = { seedDatabase };
