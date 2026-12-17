const dayjs = require('dayjs');
const Vehicle = require('../models/Vehicle');
const MaintenanceReminder = require('../models/MaintenanceReminder');
const { createNotification, notifyAllStaff } = require('./notificationService');

/**
 * Queries vehicles matching date-based, odometer-based, or insurance expiry thresholds
 * using MongoDB $or, $lte, and $expr operators.
 */
async function findVehiclesDueForMaintenance(referenceDate = new Date(), vehicleId = null) {
  const dateThreshold = dayjs(referenceDate).add(15, 'day').endOf('day').toDate();

  const matchQuery = {
    $or: [
      {
        nextServiceDueDate: { $ne: null, $lte: dateThreshold },
      },
      {
        $expr: {
          $and: [
            { $ne: ['$nextServiceDueOdometer', null] },
            { $gt: ['$nextServiceDueOdometer', 0] },
            { $lte: [{ $subtract: ['$nextServiceDueOdometer', '$currentOdometer'] }, 500] },
          ],
        },
      },
      {
        insuranceExpiryDate: { $ne: null, $lte: dateThreshold },
      },
    ],
  };

  if (vehicleId) {
    matchQuery._id = vehicleId;
  }

  return Vehicle.find(matchQuery).populate('customerId', 'name email phone');
}

function evaluateVehicleReminderTypes(vehicle, now = new Date()) {
  const alerts = [];
  const fifteenDaysOut = dayjs(now).add(15, 'day').endOf('day').toDate();

  if (vehicle.nextServiceDueDate) {
    const due = new Date(vehicle.nextServiceDueDate);
    if (due < now) {
      alerts.push({
        reminderType: 'Overdue by Date',
        dueDate: due,
        dueOdometer: vehicle.nextServiceDueOdometer,
        message: `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber}) service was due on ${dayjs(due).format('DD MMM YYYY')}.`,
        isOverdue: true,
      });
    } else if (due <= fifteenDaysOut) {
      alerts.push({
        reminderType: 'Due by Date',
        dueDate: due,
        dueOdometer: vehicle.nextServiceDueOdometer,
        message: `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber}) service is due on ${dayjs(due).format('DD MMM YYYY')}.`,
        isOverdue: false,
      });
    }
  }

  if (vehicle.nextServiceDueOdometer && vehicle.nextServiceDueOdometer > 0) {
    const diff = vehicle.nextServiceDueOdometer - vehicle.currentOdometer;
    if (diff <= 0) {
      alerts.push({
        reminderType: 'Overdue by Odometer',
        dueDate: vehicle.nextServiceDueDate,
        dueOdometer: vehicle.nextServiceDueOdometer,
        message: `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber}) exceeded due odometer ${vehicle.nextServiceDueOdometer.toLocaleString('en-IN')} km (current: ${vehicle.currentOdometer.toLocaleString('en-IN')} km).`,
        isOverdue: true,
      });
    } else if (diff <= 500) {
      alerts.push({
        reminderType: 'Due by Odometer',
        dueDate: vehicle.nextServiceDueDate,
        dueOdometer: vehicle.nextServiceDueOdometer,
        message: `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber}) is ${diff} km away from scheduled service (${vehicle.nextServiceDueOdometer.toLocaleString('en-IN')} km).`,
        isOverdue: false,
      });
    }
  }

  if (vehicle.insuranceExpiryDate) {
    const ins = new Date(vehicle.insuranceExpiryDate);
    if (ins <= fifteenDaysOut) {
      const expired = ins < now;
      alerts.push({
        reminderType: 'Insurance Expiry',
        dueDate: ins,
        dueOdometer: null,
        message: `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber}) insurance ${
          expired ? 'expired' : 'expires'
        } on ${dayjs(ins).format('DD MMM YYYY')}.`,
        isOverdue: expired,
      });
    }
  }

  return alerts;
}

/**
 * Evaluates due vehicles and persists active reminders & deduplicated notifications.
 */
async function syncMaintenanceReminders({ vehicleId = null, session = null } = {}) {
  const now = new Date();
  const vehicles = await findVehiclesDueForMaintenance(now, vehicleId);
  const createdOrExisting = [];

  for (const vehicle of vehicles) {
    const alerts = evaluateVehicleReminderTypes(vehicle, now);
    const customerId = vehicle.customerId?._id || vehicle.customerId;

    for (const alert of alerts) {
      let reminder = await MaintenanceReminder.findOne({
        vehicleId: vehicle._id,
        reminderType: alert.reminderType,
        status: 'Active',
      }).session(session || null);

      if (!reminder) {
        try {
          const doc = {
            vehicleId: vehicle._id,
            customerId,
            reminderType: alert.reminderType,
            dueDate: alert.dueDate,
            dueOdometer: alert.dueOdometer,
            currentOdometerAtTrigger: vehicle.currentOdometer,
            message: alert.message,
            status: 'Active',
          };
          if (session) {
            const [created] = await MaintenanceReminder.create([doc], { session });
            reminder = created;
          } else {
            reminder = await MaintenanceReminder.create(doc);
          }

          const notifType = alert.isOverdue ? 'Overdue Maintenance' : 'Upcoming Maintenance';
          const cycleKey = alert.dueDate
            ? dayjs(alert.dueDate).format('YYYY-MM')
            : `odo-${alert.dueOdometer || 0}`;
          const dedupeKey = `maint:${vehicle._id}:${alert.reminderType}:${cycleKey}`;

          await createNotification(
            {
              userId: customerId,
              vehicleId: vehicle._id,
              type: notifType,
              title: `${alert.reminderType} Alert`,
              message: alert.message,
              link: '/customer/vehicles',
              dedupeKey,
            },
            session
          );

          await notifyAllStaff(
            {
              vehicleId: vehicle._id,
              type: notifType,
              title: `${alert.reminderType} - ${vehicle.registrationNumber}`,
              message: alert.message,
              link: '/staff/maintenance',
              dedupePrefix: dedupeKey,
            },
            session
          );
        } catch (err) {
          if (err.code !== 11000) {
            throw err;
          }
          reminder = await MaintenanceReminder.findOne({
            vehicleId: vehicle._id,
            reminderType: alert.reminderType,
            status: 'Active',
          }).session(session || null);
        }
      }

      if (reminder) {
        createdOrExisting.push(reminder);
      }
    }
  }

  return createdOrExisting;
}

/**
 * Updates vehicle maintenance schedule after service completion and completes prior active reminders.
 */
async function scheduleNextMaintenanceAfterService(vehicleId, odometerAtService, completionDate = new Date(), session = null) {
  const nextDueDate = dayjs(completionDate).add(6, 'month').toDate();
  const nextDueOdometer = Number(odometerAtService || 0) + 10000;

  const vehicle = await Vehicle.findById(vehicleId).session(session || null);
  if (!vehicle) return null;

  vehicle.lastServiceDate = completionDate;
  vehicle.nextServiceDueDate = nextDueDate;
  vehicle.nextServiceDueOdometer = nextDueOdometer;
  if (Number(odometerAtService) > vehicle.currentOdometer) {
    vehicle.currentOdometer = Number(odometerAtService);
  }
  await vehicle.save({ session });

  await MaintenanceReminder.updateMany(
    {
      vehicleId: vehicle._id,
      status: 'Active',
      reminderType: { $in: ['Due by Date', 'Due by Odometer', 'Overdue by Date', 'Overdue by Odometer'] },
    },
    {
      $set: {
        status: 'Completed',
        completedAt: completionDate,
      },
    },
    { session }
  );

  return vehicle;
}

module.exports = {
  findVehiclesDueForMaintenance,
  evaluateVehicleReminderTypes,
  syncMaintenanceReminders,
  scheduleNextMaintenanceAfterService,
};
