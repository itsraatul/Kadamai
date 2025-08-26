const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');

// Route for a single product page, e.g., /product/123
router.get('/:id', productController.getProductPage);

module.exports = router;