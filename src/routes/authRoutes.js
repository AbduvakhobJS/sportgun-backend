const express = require('express');
const router = express.Router();
// Hammasini bitta obyektdan destrukturizatsiya qilib olamiz
const { login, userRegister, userLogin } = require('../controllers/authController');

// Admin uchun
router.post('/login', login); 

// Foydalanuvchilar (Users) uchun
router.post('/user/register', userRegister);
router.post('/user/login', userLogin);

module.exports = router;