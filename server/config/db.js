const mongoose = require('mongoose');
const dns = require('dns');
const config = require('./env');

let supportsTransactions = false;

/**
 * Checks whether the connected MongoDB deployment supports multi-document ACID transactions
 * (Atlas clusters and local replica sets return a setName or msg === 'isdbgrid').
 */
async function detectTransactionSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return supportsTransactions;
  } catch (err) {
    supportsTransactions = false;
    return false;
  }
}

async function connectDB(uri = config.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    await detectTransactionSupport();
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  let conn;
  try {
    conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
  } catch (err) {
    if (uri.startsWith('mongodb+srv://') && (err.code === 'ECONNREFUSED' || err.syscall === 'querySrv')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
      });
    } else {
      throw err;
    }
  }

  await detectTransactionSupport();
  if (config.nodeEnv !== 'test') {
    console.log(
      `[MongoDB] Connected: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name} (Transactions: ${
        supportsTransactions ? 'enabled' : 'standalone-fallback'
      })`
    );
  }
  return conn.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Runs a database callback inside a MongoDB ACID transaction when supported
 * (replica set or Atlas). On standalone local MongoDB without replica set,
 * executes the callback directly with session=null so local dev still works.
 */
async function runInTransaction(work) {
  if (!supportsTransactions) {
    await detectTransactionSupport();
  }

  if (!supportsTransactions) {
    return work(null);
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function isTransactionsSupported() {
  return supportsTransactions;
}

module.exports = {
  connectDB,
  disconnectDB,
  runInTransaction,
  isTransactionsSupported,
  detectTransactionSupport,
};
