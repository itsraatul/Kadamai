const express = require('express');
const router = express.Router();
const buyerController = require('../controllers/buyerController');

router.get('/dashboard', buyerController.getDashboard);
router.get('/purchase/:productId', buyerController.getPurchasePage); // Add this
router.post('/create-escrow', buyerController.createEscrow); // Add this

module.exports = router;