const cron = require('node-cron');
const { syncMaintenanceReminders } = require('../services/maintenanceService');

let scheduledTask = null;

function startReminderCron() {
  if (scheduledTask) return scheduledTask;

  // Runs every day at 08:00 AM server time
  scheduledTask = cron.schedule('0 8 * * *', async () => {
    try {
      await syncMaintenanceReminders();
    } catch (err) {
      console.error('[Cron] Maintenance reminder sync failed:', err.message);
    }
  });

  return scheduledTask;
}

function stopReminderCron() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  startReminderCron,
  stopReminderCron,
};
