const { connectDB, disconnectDB } = require('./config/db');
const { seedDatabase } = require('./seeders/seedData');

async function main() {
  try {
    await connectDB();
    await seedDatabase();
  } catch (err) {
    console.error('[Seed] Error seeding database:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

main();
