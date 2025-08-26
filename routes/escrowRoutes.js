const express = require('express');
const router = express.Router();
const escrowController = require('../controllers/escrowController');
const upload = require('../utils/upload');

router.get('/:escrowId', escrowController.getEscrowPage);
router.post('/:escrowId/release', escrowController.releaseMilestone);

router.post('/:escrowId/pack', upload, escrowController.confirmPacking);
router.post('/:escrowId/ship', escrowController.markAsShipped); // Add this line
module.exports = router;