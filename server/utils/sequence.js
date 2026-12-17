const Counter = require('../models/Counter');

/**
 * Atomically generates a unique, sequential formatted document number
 * (safe under concurrent requests) using MongoDB $inc + upsert.
 */
async function getNextSequence(prefix, session = null) {
  const year = new Date().getFullYear();
  const key = `${prefix}-${year}`;
  const options = {
    new: true,
    upsert: true,
  };
  if (session) {
    options.session = session;
  }

  const counter = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    options
  );

  const padded = String(counter.seq).padStart(4, '0');
  return `${prefix}-${year}-${padded}`;
}

module.exports = { getNextSequence };
