const Notification = require('../models/Notification');
const User = require('../models/User');

async function createNotification(
  { userId, vehicleId = null, type = 'General', title, message, link = '', dedupeKey = null },
  session = null
) {
  try {
    if (dedupeKey) {
      const existing = await Notification.findOne({ userId, dedupeKey }).session(session || null);
      if (existing) {
        return existing;
      }
    }

    const payload = {
      userId,
      vehicleId,
      type,
      title,
      message,
      link,
      dedupeKey,
    };

    if (session) {
      const [created] = await Notification.create([payload], { session });
      return created;
    }
    return await Notification.create(payload);
  } catch (err) {
    if (err.code === 11000) {
      return null;
    }
    throw err;
  }
}

async function notifyAllStaff(
  { vehicleId = null, type = 'General', title, message, link = '', dedupePrefix = null },
  session = null
) {
  const staffMembers = await User.find({ role: 'staff', isActive: true })
    .select('_id')
    .session(session || null);

  const results = [];
  for (const staff of staffMembers) {
    const dedupeKey = dedupePrefix ? `${dedupePrefix}:${staff._id}` : null;
    const notif = await createNotification(
      {
        userId: staff._id,
        vehicleId,
        type,
        title,
        message,
        link,
        dedupeKey,
      },
      session
    );
    if (notif) results.push(notif);
  }
  return results;
}

module.exports = {
  createNotification,
  notifyAllStaff,
};
