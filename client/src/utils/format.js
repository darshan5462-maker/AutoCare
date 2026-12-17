import dayjs from 'dayjs';

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-IN');
}

export function formatDate(date, fmt = 'DD MMM YYYY') {
  if (!date) return '—';
  return dayjs(date).format(fmt);
}

export function formatDateTime(date) {
  if (!date) return '—';
  return dayjs(date).format('DD MMM YYYY, hh:mm A');
}

export function getStatusColor(status) {
  switch (status) {
    case 'Pending':
    case 'Booked':
    case 'Partial':
    case 'Due by Date':
    case 'Due by Odometer':
    case 'Insurance Expiry':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
    case 'In Progress':
    case 'Inspection':
    case 'Approved':
    case 'Checked In':
    case 'Quality Check':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60';
    case 'Completed':
    case 'Delivered':
    case 'Paid':
    case 'Done':
    case 'Converted to Job Card':
    case 'Stock In':
    case 'Return':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
    case 'Cancelled':
    case 'Rejected':
    case 'Unpaid':
    case 'Refunded':
    case 'Overdue by Date':
    case 'Overdue by Odometer':
    case 'Stock Out':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60';
    case 'Waiting for Parts':
    case 'Adjustment':
      return 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/60';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

export const SERVICE_CATEGORIES = [
  'General Service',
  'Oil Change',
  'Brake Service',
  'Engine Diagnostics',
  'AC Repair',
  'Wheel Alignment',
  'Electrical',
  'Bodywork',
  'Battery & Tyres',
  'Other',
];

export const TIME_SLOTS = [
  '09:30 AM',
  '10:00 AM',
  '11:30 AM',
  '02:00 PM',
  '04:00 PM',
  '05:00 PM',
];

export const JOB_CARD_STATUSES = [
  'Booked',
  'Inspection',
  'In Progress',
  'Waiting for Parts',
  'Quality Check',
  'Completed',
  'Delivered',
];

export const PART_CATEGORIES = [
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

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];
