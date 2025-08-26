const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isAdmin } = require('../middleware/authMiddleware'); // Import our new middleware

// Protect all routes in this file with the isAdmin middleware
router.get('/dashboard', isAdmin, adminController.getAdminDashboard);

module.exports = router;