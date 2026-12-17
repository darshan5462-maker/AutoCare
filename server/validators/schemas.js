const { z } = require('zod');
const { APPOINTMENT_STATUSES, SERVICE_CATEGORIES } = require('../models/Appointment');
const { JOB_CARD_STATUSES, TASK_STATUSES } = require('../models/ServiceRecord');
const { PART_CATEGORIES } = require('../models/SparePart');
const { PAYMENT_METHODS } = require('../models/Payment');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid ID format');

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(8, 'Valid phone number is required').max(20),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  address: z.string().max(250).optional().default(''),
  city: z.string().max(80).optional().default(''),
  state: z.string().max(80).optional().default(''),
  pinCode: z.string().max(12).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const profileUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().min(8).max(20).optional(),
  address: z.string().max(250).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  pinCode: z.string().max(12).optional(),
  designation: z.string().max(100).optional(),
});

const passwordUpdateSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

const customerCreateSchema = z.object({
  name: z.string().min(2, 'Name is required').max(100),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(8, 'Valid phone number is required').max(20),
  password: z.string().min(6).max(100).optional(),
  address: z.string().max(250).optional().default(''),
  city: z.string().max(80).optional().default(''),
  state: z.string().max(80).optional().default(''),
  pinCode: z.string().max(12).optional().default(''),
});

const customerUpdateSchema = customerCreateSchema.partial();

const vehicleCreateSchema = z.object({
  customerId: objectIdSchema.optional(),
  registrationNumber: z.string().min(4, 'Registration number is required').max(20),
  make: z.string().min(1, 'Make is required').max(60),
  model: z.string().min(1, 'Model is required').max(60),
  manufacturingYear: z.coerce.number().int().min(1970).max(2035),
  vehicleType: z.enum(['Hatchback', 'Sedan', 'SUV', 'Motorcycle', 'Commercial', 'Other']).default('Hatchback'),
  fuelType: z.enum(['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid']).default('Petrol'),
  colour: z.string().max(40).optional().default('Silver'),
  vinNumber: z.string().max(40).optional().default(''),
  engineNumber: z.string().max(40).optional().default(''),
  currentOdometer: z.coerce.number().min(0, 'Odometer cannot be negative'),
  lastServiceDate: z.string().nullable().optional(),
  nextServiceDueDate: z.string().nullable().optional(),
  nextServiceDueOdometer: z.coerce.number().min(0).optional(),
  insuranceExpiryDate: z.string().nullable().optional(),
  vehicleImage: z.string().optional().default(''),
});

const vehicleUpdateSchema = vehicleCreateSchema.partial();

const odometerUpdateSchema = z.object({
  currentOdometer: z.coerce.number().min(0, 'Odometer cannot be negative'),
});

const appointmentCreateSchema = z.object({
  customerId: objectIdSchema.optional(),
  vehicleId: objectIdSchema,
  preferredDate: z.string().min(1, 'Preferred date is required'),
  preferredTime: z.string().min(1, 'Preferred time slot is required'),
  serviceCategory: z.enum(SERVICE_CATEGORIES).default('General Service'),
  currentOdometer: z.coerce.number().min(0),
  complaintDescription: z.string().min(3, 'Complaint description is required').max(1000),
  additionalNotes: z.string().max(1000).optional().default(''),
});

const appointmentUpdateSchema = z.object({
  preferredDate: z.string().optional(),
  preferredTime: z.string().optional(),
  serviceCategory: z.enum(SERVICE_CATEGORIES).optional(),
  currentOdometer: z.coerce.number().min(0).optional(),
  complaintDescription: z.string().min(3).max(1000).optional(),
  additionalNotes: z.string().max(1000).optional(),
  assignedStaff: objectIdSchema.nullable().optional(),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
});

const appointmentStatusSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES),
  assignedStaff: objectIdSchema.nullable().optional(),
  rejectionReason: z.string().max(500).optional(),
});

const appointmentConvertSchema = z.object({
  mechanicName: z.string().min(2).max(100).optional(),
  assignedStaff: objectIdSchema.nullable().optional(),
  estimatedDeliveryDate: z.string().nullable().optional(),
  inspectionNotes: z.string().max(1000).optional(),
});

const serviceRecordCreateSchema = z.object({
  appointmentId: objectIdSchema.nullable().optional(),
  customerId: objectIdSchema,
  vehicleId: objectIdSchema,
  serviceCategory: z.enum(SERVICE_CATEGORIES).optional().default('General Service'),
  assignedStaff: objectIdSchema.nullable().optional(),
  mechanicName: z.string().min(2).max(100).optional().default('Senior Technician'),
  checkInDate: z.string().optional(),
  odometerAtService: z.coerce.number().min(0),
  complaintDescription: z.string().min(3).max(1000),
  inspectionNotes: z.string().max(1000).optional().default(''),
  estimatedDeliveryDate: z.string().nullable().optional(),
});

const serviceRecordUpdateSchema = z.object({
  serviceCategory: z.enum(SERVICE_CATEGORIES).optional(),
  assignedStaff: objectIdSchema.nullable().optional(),
  mechanicName: z.string().min(2).max(100).optional(),
  odometerAtService: z.coerce.number().min(0).optional(),
  complaintDescription: z.string().min(3).max(1000).optional(),
  inspectionNotes: z.string().max(1000).optional(),
  estimatedDeliveryDate: z.string().nullable().optional(),
});

const serviceStatusSchema = z.object({
  serviceStatus: z.enum(JOB_CARD_STATUSES),
  inspectionNotes: z.string().max(1000).optional(),
});

const taskCreateSchema = z.object({
  taskName: z.string().min(2, 'Task name is required').max(150),
  description: z.string().max(500).optional().default(''),
  technicianName: z.string().max(100).optional().default('Senior Technician'),
  labourCost: z.coerce.number().min(0, 'Labour cost cannot be negative'),
  taskStatus: z.enum(TASK_STATUSES).optional().default('Pending'),
  notes: z.string().max(500).optional().default(''),
});

const taskUpdateSchema = taskCreateSchema.partial();

const partAddSchema = z.object({
  sparePartId: objectIdSchema,
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
});

const partUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
});

const sparePartCreateSchema = z.object({
  partName: z.string().min(2, 'Part name is required').max(150),
  partCode: z.string().min(2, 'Part code is required').max(40),
  category: z.enum(PART_CATEGORIES),
  manufacturer: z.string().max(100).optional().default('OEM'),
  description: z.string().max(500).optional().default(''),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  availableQuantity: z.coerce.number().int().min(0).default(0),
  minimumStockLevel: z.coerce.number().int().min(0).default(5),
  supplierName: z.string().max(120).optional().default(''),
  supplierContact: z.string().max(40).optional().default(''),
});

const sparePartUpdateSchema = sparePartCreateSchema.partial();

const stockAdjustSchema = z.object({
  transactionType: z.enum(['Stock In', 'Stock Out', 'Adjustment', 'Return']),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
  notes: z.string().max(300).optional().default(''),
});

const invoiceGenerateSchema = z.object({
  serviceRecordId: objectIdSchema,
  additionalCharges: z.coerce.number().min(0).optional().default(0),
  discount: z.coerce.number().min(0).optional().default(0),
  gstRate: z.coerce.number().min(0).max(50).optional(),
  notes: z.string().max(500).optional().default(''),
});

const invoiceUpdateSchema = z.object({
  additionalCharges: z.coerce.number().min(0).optional(),
  discount: z.coerce.number().min(0).optional(),
  gstRate: z.coerce.number().min(0).max(50).optional(),
  notes: z.string().max(500).optional(),
});

const paymentCreateSchema = z.object({
  serviceRecordId: objectIdSchema,
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  transactionReference: z.string().max(100).nullable().optional(),
  paymentDate: z.string().optional(),
  notes: z.string().max(500).optional().default(''),
});

const refundSchema = z.object({
  amount: z.coerce.number().positive('Refund amount must be greater than zero').optional(),
  reason: z.string().min(3, 'Refund reason is required').max(500),
});

module.exports = {
  registerSchema,
  loginSchema,
  profileUpdateSchema,
  passwordUpdateSchema,
  customerCreateSchema,
  customerUpdateSchema,
  vehicleCreateSchema,
  vehicleUpdateSchema,
  odometerUpdateSchema,
  appointmentCreateSchema,
  appointmentUpdateSchema,
  appointmentStatusSchema,
  appointmentConvertSchema,
  serviceRecordCreateSchema,
  serviceRecordUpdateSchema,
  serviceStatusSchema,
  taskCreateSchema,
  taskUpdateSchema,
  partAddSchema,
  partUpdateSchema,
  sparePartCreateSchema,
  sparePartUpdateSchema,
  stockAdjustSchema,
  invoiceGenerateSchema,
  invoiceUpdateSchema,
  paymentCreateSchema,
  refundSchema,
};
