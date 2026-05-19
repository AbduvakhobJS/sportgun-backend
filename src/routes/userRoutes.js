const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const verifyToken = require('../middleware/authMiddleware');

// '/' belgisi app.use dagi '/api/users' ga ulanadi
router.get('/all', verifyToken, userController.getAllUsers); 
router.post('/toggle-affiliate', verifyToken, userController.toggleAffiliateStatus);
router.delete('/:id', verifyToken, userController.deleteUser); // Yangi o'chirish yo'li

module.exports = router;