const express = require('express');
const router = express.Router();
const artisanController = require('../controllers/artisanController');
const upload = require('../utils/upload');

// Dashboard and Create
router.get('/dashboard', artisanController.getDashboard);
router.post('/products', upload, artisanController.createProduct);

// NEW: Edit routes
router.get('/product/edit/:id', artisanController.getEditProductPage);
router.post('/product/edit/:id', upload, artisanController.updateProduct);

// NEW: Delete route
router.post('/product/delete/:id', artisanController.deleteProduct);

module.exports = router;