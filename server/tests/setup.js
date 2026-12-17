const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');

let mongodProc = null;
let tmpDbDir = null;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function findMongodBinary() {
  const candidates = [
    process.env.MONGOD_PATH,
    'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'mongod',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (bin === 'mongod' || fs.existsSync(bin)) {
      return bin;
    }
  }
  throw new Error('Could not locate mongod binary for integration tests.');
}

async function waitForPort(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ready = await new Promise((resolve) => {
      const sock = net.connect(port, '127.0.0.1');
      sock.on('connect', () => {
        sock.destroy();
        resolve(true);
      });
      sock.on('error', () => resolve(false));
    });
    if (ready) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for mongod on port ${port}`);
}

async function startTestMongo() {
  process.env.NODE_ENV = 'test';
  if (process.env.MONGODB_TEST_URI) {
    await connectDB(process.env.MONGODB_TEST_URI);
    return;
  }

  const port = await getFreePort();
  tmpDbDir = path.resolve(__dirname, `../../.tmp/test-mongo-${port}-${Date.now()}`);
  fs.mkdirSync(tmpDbDir, { recursive: true });

  const mongodBin = findMongodBinary();
  mongodProc = spawn(
    mongodBin,
    [
      '--dbpath',
      tmpDbDir,
      '--port',
      String(port),
      '--bind_ip',
      '127.0.0.1',
      '--replSet',
      'rs0',
      '--quiet',
    ],
    { stdio: 'ignore' }
  );

  await waitForPort(port, 20000);

  // Initialize single-node replica set so ACID transactions run natively
  const directUri = `mongodb://127.0.0.1:${port}/autocare_test?directConnection=true`;
  await mongoose.connect(directUri, { serverSelectionTimeoutMS: 10000 });
  const admin = mongoose.connection.db.admin();
  try {
    await admin.command({
      replSetInitiate: {
        _id: 'rs0',
        members: [{ _id: 0, host: `127.0.0.1:${port}` }],
      },
    });
  } catch (err) {
    // Ignore if already initiated
  }

  // Wait until node becomes primary
  const startWait = Date.now();
  while (Date.now() - startWait < 15000) {
    const hello = await admin.command({ hello: 1 });
    if (hello.isWritablePrimary || hello.ismaster) break;
    await new Promise((r) => setTimeout(r, 200));
  }

  await mongoose.disconnect();
  await connectDB(`mongodb://127.0.0.1:${port}/autocare_test?replicaSet=rs0&directConnection=true`);
}

async function stopTestMongo() {
  await disconnectDB();
  if (mongodProc) {
    mongodProc.kill();
    mongodProc = null;
  }
  if (tmpDbDir && fs.existsSync(tmpDbDir)) {
    try {
      fs.rmSync(tmpDbDir, { recursive: true, force: true });
    } catch {
      // Ignore Windows file-lock cleanup delay
    }
  }
}

module.exports = {
  startTestMongo,
  stopTestMongo,
};
