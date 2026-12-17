const AuditLog = require('../models/AuditLog');

async function logAudit(
  { user, action, entityType, entityId, description, metadata = {} },
  session = null
) {
  if (!user || !user._id) return null;

  const doc = {
    userId: user._id,
    userName: user.name || '',
    userRole: user.role || 'staff',
    action,
    entityType,
    entityId: String(entityId),
    description,
    metadata,
  };

  if (session) {
    const [created] = await AuditLog.create([doc], { session });
    return created;
  }
  return AuditLog.create(doc);
}

module.exports = { logAudit };
