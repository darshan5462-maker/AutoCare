const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoiceController');
const { protect, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { invoiceGenerateSchema, invoiceUpdateSchema } = require('../validators/schemas');

router.use(protect);

router.get('/', invoiceController.getInvoices);
router.post('/', authorize('staff'), validate(invoiceGenerateSchema), invoiceController.generateInvoice);
router.get('/:id', invoiceController.getInvoiceById);
router.put('/:id', authorize('staff'), validate(invoiceUpdateSchema), invoiceController.updateInvoice);
router.get('/:id/pdf', invoiceController.downloadInvoicePdf);

module.exports = router;
