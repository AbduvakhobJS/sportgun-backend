const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { 
  getAllCategories, 
  getCategoryById, 
  createCategory, 
  updateCategory, 
  deleteCategory 
} = require('../controllers/categoryController');
const verifyToken = require('../middleware/authMiddleware');



router.post('/', verifyToken, upload.single('image'),  createCategory);
router.put('/:id', verifyToken, upload.single('image'), updateCategory); // Tahrirlash
router.delete('/:id', verifyToken, deleteCategory);


router.get('/', verifyToken, getAllCategories); // Barcha kategoriyalarni olish);
router.get('/:id', verifyToken, getCategoryById); // Bitta kategoriyani olish
module.exports = router;