const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { customerCreateSchema, customerUpdateSchema } = require('../validators/schemas');

router.use(protect);

router.get('/', authorize('staff'), customerController.getCustomers);
router.post('/', authorize('staff'), validate(customerCreateSchema), customerController.createCustomer);
router.get('/:id', customerController.getCustomerById);
router.put('/:id', authorize('staff'), validate(customerUpdateSchema), customerController.updateCustomer);
router.delete('/:id', authorize('staff'), customerController.deleteCustomer);

module.exports = router;
