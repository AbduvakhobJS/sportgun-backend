const express = require('express');
const router = express.Router();
const refController = require('../controllers/refController');
const verifyToken = require('../middleware/authMiddleware');
// const { adminAuth } = require('../middleware/auth'); // Agar adminlikni tekshirmoqchi bo'lsangiz

router.get('/all', verifyToken, refController.getAllReferrals);
router.get('/stats', verifyToken, refController.getReferrerStats);
router.put('/update/:id', verifyToken, refController.updateReferralStatus);
router.post('/create-affiliate', verifyToken, refController.createAffiliate); // Hamkor yaratish uchun endpoint

module.exports = router;