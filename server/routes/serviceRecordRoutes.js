const express = require('express');
const router = express.Router();
const srController = require('../controllers/serviceRecordController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  serviceRecordCreateSchema,
  serviceRecordUpdateSchema,
  serviceStatusSchema,
  taskCreateSchema,
  taskUpdateSchema,
  partAddSchema,
  partUpdateSchema,
} = require('../validators/schemas');

router.use(protect);

router.get('/', srController.getServiceRecords);
router.post('/', authorize('staff'), validate(serviceRecordCreateSchema), srController.createServiceRecord);
router.get('/:id', srController.getServiceRecordById);
router.put('/:id', authorize('staff'), validate(serviceRecordUpdateSchema), srController.updateServiceRecord);
router.patch('/:id/status', authorize('staff'), validate(serviceStatusSchema), srController.updateServiceStatus);

// Embedded Tasks CRUD ($push, positional $, $pull)
router.post('/:id/tasks', authorize('staff'), validate(taskCreateSchema), srController.addTask);
router.put('/:id/tasks/:taskId', authorize('staff'), validate(taskUpdateSchema), srController.updateTask);
router.delete('/:id/tasks/:taskId', authorize('staff'), srController.deleteTask);

// Embedded Spare Parts CRUD (Atomic inventory + transactions + arrayFilters/$pull)
router.post('/:id/parts', authorize('staff'), validate(partAddSchema), srController.addPart);
router.put('/:id/parts/:partId', authorize('staff'), validate(partUpdateSchema), srController.updatePart);
router.delete('/:id/parts/:partId', authorize('staff'), srController.deletePart);

module.exports = router;
