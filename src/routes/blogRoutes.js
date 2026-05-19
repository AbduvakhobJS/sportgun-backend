const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { getAllBlogs, getBlogBySlug, createBlog, updateBlog, deleteBlog } = require('../controllers/blogController');
const verifyToken = require('../middleware/authMiddleware');




router.get('/', verifyToken, getAllBlogs);
router.get('/:slug', verifyToken, getBlogBySlug);
router.post('/', verifyToken, upload.single('image'), createBlog);
router.delete('/:id', verifyToken, deleteBlog);
router.put('/:id', verifyToken, upload.single('image'), updateBlog);

module.exports = router;