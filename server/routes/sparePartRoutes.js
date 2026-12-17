const express = require('express');
const router = express.Router();
const sparePartController = require('../controllers/sparePartController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  sparePartCreateSchema,
  sparePartUpdateSchema,
  stockAdjustSchema,
} = require('../validators/schemas');

router.use(protect, authorize('staff'));

router.get('/', sparePartController.getSpareParts);
router.get('/transactions', sparePartController.getInventoryTransactions);
router.post('/', validate(sparePartCreateSchema), sparePartController.createSparePart);
router.put('/:id', validate(sparePartUpdateSchema), sparePartController.updateSparePart);
router.patch('/:id/stock', validate(stockAdjustSchema), sparePartController.adjustStock);
router.delete('/:id', sparePartController.deleteSparePart);

module.exports = router;
