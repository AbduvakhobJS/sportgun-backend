const express = require('express');
const router = express.Router();
const { 
    getAllOrders, 
    updateOrderStatus, 
    deleteOrder, 
    createOrder, 
    getUserOrders 
} = require('../controllers/orderController');
const verifyToken = require('../middleware/authMiddleware');

// 1. Yangi zayavka yaratish
// Multer (upload.single) olib tashlandi, chunki endi chek yuklanmaydi
router.post('/', verifyToken, createOrder); 

// 2. Admin uchun barcha zayavkalarni olish
router.get('/', verifyToken, getAllOrders); 

// 3. Zayavka statusini o'zgartirish (pending -> completed va h.k.)
router.patch('/:id', verifyToken, updateOrderStatus); 

// 4. Zayavkani o'chirish
router.delete('/:id', verifyToken, deleteOrder); 

// 5. Ma'lum bir foydalanuvchining zayavkalarini olish
router.get('/user/:userId', verifyToken, getUserOrders);

module.exports = router;