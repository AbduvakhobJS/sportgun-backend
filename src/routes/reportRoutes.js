const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const verifyToken = require('../middleware/authMiddleware');

// Savdo hisobotini olish
// Manzil: GET /api/reports/sales
router.get('/sales', verifyToken, reportController.getSalesReport);

// Agar kelajakda boshqa hisobotlar kerak bo'lsa, shu yerga qo'shiladi:
// router.get('/referral-stats', verifyToken, reportController.getRefStats);

module.exports = router;