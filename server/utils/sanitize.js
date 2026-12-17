/**
 * Recursively strips MongoDB query operators ($-prefixed keys and dotted keys)
 * from untrusted request payloads to protect against NoSQL injection.
 */
function sanitizeInput(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeInput);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeInput(val);
    }
    return clean;
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

/**
 * Escapes special regex characters when building safe case-insensitive search queries.
 */
function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  sanitizeInput,
  escapeRegex,
};
