const app = require('./app');
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { startReminderCron, stopReminderCron } = require('./jobs/reminderJob');

let server;

async function startServer() {
  try {
    await connectDB();
    startReminderCron();

    server = app.listen(config.port, () => {
      console.log(`[AutoCare API] Running on http://localhost:${config.port} (${config.nodeEnv})`);
    });
  } catch (err) {
    console.error('[AutoCare API] Failed to start:', err.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`[AutoCare API] Received ${signal}. Shutting down gracefully...`);
  stopReminderCron();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
