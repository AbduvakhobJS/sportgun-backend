const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

const deleteFile = (filePath) => {
  if (!filePath) return;
  const fullPath = path.join(__dirname, '../../', filePath);
  if (fs.existsSync(fullPath)) {
    try { fs.unlinkSync(fullPath); } catch (err) { console.error(err); }
  }
};

// Barcha bloglarni olish
const getAllBlogs = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM blogs ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Bitta blogni olish (Slug yoki ID bo'yicha)
const getBlogBySlug = async (req, res) => {
  const { slug } = req.params;
  try {
    const result = await pool.query('SELECT * FROM blogs WHERE slug = $1', [slug]);
    if (result.rows.length === 0) return res.status(404).json({ message: "Maqola topilmadi" });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Blog yaratish
const createBlog = async (req, res) => {
  const { title, content, author } = req.body;
  const slug = req.body.slug || title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
  const image = req.file ? req.file.path : null;

  try {
    const result = await pool.query(
      'INSERT INTO blogs (title, slug, content, image, author) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [title, slug, content, image, author]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (image) deleteFile(image);
    res.status(500).json({ error: error.message });
  }
};

// Blogni o'chirish
const deleteBlog = async (req, res) => {
  const { id } = req.params;
  try {
    const blog = await pool.query('SELECT image FROM blogs WHERE id = $1', [id]);
    if (blog.rows.length > 0 && blog.rows[0].image) {
      deleteFile(blog.rows[0].image);
    }
    await pool.query('DELETE FROM blogs WHERE id = $1', [id]);
    res.json({ message: "Maqola o'chirildi" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Blogni tahrirlash (PUT)
const updateBlog = async (req, res) => {
  const { id } = req.params;
  const { title, content, author, slug } = req.body;
  const newImage = req.file ? req.file.path : null;

  try {
    // 1. Agar yangi rasm yuklangan bo'lsa, eskisini diskdan o'chiramiz
    if (newImage) {
      const oldBlog = await pool.query('SELECT image FROM blogs WHERE id = $1', [id]);
      if (oldBlog.rows.length > 0 && oldBlog.rows[0].image) {
        deleteFile(oldBlog.rows[0].image);
      }

      const result = await pool.query(
        'UPDATE blogs SET title=$1, content=$2, author=$3, slug=$4, image=$5 WHERE id=$6 RETURNING *',
        [title, content, author, slug, newImage, id]
      );
      return res.json(result.rows[0]);
    } else {
      // 2. Rasm o'zgarmasa, faqat tekstlarni yangilaymiz
      const result = await pool.query(
        'UPDATE blogs SET title=$1, content=$2, author=$3, slug=$4 WHERE id=$5 RETURNING *',
        [title, content, author, slug, id]
      );
      if (result.rows.length === 0) return res.status(404).json({ message: "Maqola topilmadi" });
      res.json(result.rows[0]);
    }
  } catch (error) {
    if (newImage) deleteFile(newImage); // Xato bo'lsa, yangi yuklangan rasmni tozalaymiz
    res.status(500).json({ error: error.message });
  }
};

// Export qismiga updateBlog ni qo'shishni unutma:
module.exports = { 
  getAllBlogs, 
  getBlogBySlug, 
  createBlog, 
  updateBlog, // <---
  deleteBlog 
};