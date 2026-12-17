const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  registerSchema,
  loginSchema,
  profileUpdateSchema,
  passwordUpdateSchema,
} = require('../validators/schemas');

router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);
router.get('/me', protect, authController.getMe);
router.put('/profile', protect, validate(profileUpdateSchema), authController.updateProfile);
router.put('/password', protect, validate(passwordUpdateSchema), authController.updatePassword);
router.get('/staff-list', protect, authorize('staff'), authController.listStaff);

module.exports = router;
