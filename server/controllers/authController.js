const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../services/auditService');

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, address, city, state, pinCode } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    phone,
    passwordHash,
    role: 'customer',
    address,
    city,
    state,
    pinCode,
  });

  await logAudit({
    user,
    action: 'CUSTOMER_REGISTERED',
    entityType: 'User',
    entityId: user._id,
    description: `New customer self-registered: ${user.name} (${user.email})`,
  });

  const token = signToken(user);
  res.status(201).json({
    success: true,
    token,
    user: user.toJSON(),
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signToken(user);
  res.json({
    success: true,
    token,
    user: user.toJSON(),
  });
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user.toJSON(),
  });
});

// PUT /api/auth/profile
const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'phone', 'address', 'city', 'state', 'pinCode'];
  if (req.user.role === 'staff') {
    allowedFields.push('designation');
  }

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      req.user[field] = req.body[field];
    }
  }

  await req.user.save();

  await logAudit({
    user: req.user,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: req.user._id,
    description: `Updated profile details for ${req.user.name}.`,
  });

  res.json({
    success: true,
    user: req.user.toJSON(),
  });
});

// PUT /api/auth/password
const updatePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+passwordHash');
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();

  await logAudit({
    user,
    action: 'PASSWORD_UPDATED',
    entityType: 'User',
    entityId: user._id,
    description: `Password changed for ${user.email}.`,
  });

  res.json({
    success: true,
    message: 'Password updated successfully.',
  });
});

// GET /api/auth/staff-list (Staff only - for assigning advisors)
const listStaff = asyncHandler(async (req, res) => {
  const staff = await User.find({ role: 'staff', isActive: true })
    .select('name email phone designation')
    .sort({ name: 1 });

  res.json({
    success: true,
    data: staff,
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  updatePassword,
  listStaff,
};
