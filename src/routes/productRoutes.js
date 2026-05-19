const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { 
  getAllProducts, 
  getProductById, 
  createProduct, 
  updateProduct, 
  deleteProduct 
} = require('../controllers/productController');
const verifyToken = require('../middleware/authMiddleware');

// Ochiq yo'llar (hamma ko'ra oladi)
router.get('/', verifyToken, getAllProducts);
router.get('/:id', verifyToken, getProductById);

// Admin yo'llari (keyinchalik bularga Middleware qo'shamiz)
router.post('/', verifyToken, upload.array('images', 3), createProduct);
router.put('/:id', verifyToken, upload.array('images', 3), updateProduct);
router.delete('/:id', verifyToken, deleteProduct);

module.exports = router;