const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

// Faylni o'chirish yordamchisi
const deleteFile = (filePath) => {
  if (!filePath) return;
  const fullPath = path.join(__dirname, '../../', filePath);
  if (fs.existsSync(fullPath)) {
    try { fs.unlinkSync(fullPath); } catch (err) { console.error(err); }
  }
};

// 1. Barcha kategoriyalarni olish
const getAllCategories = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM categories ORDER BY id ASC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 2. Kategoriya yaratish (Rasm bilan)
// src/controllers/categoryController.js ichida
const createCategory = async (req, res) => {
  const { name } = req.body;
  
  // Agar slug kelmasa, name'dan yasaymiz
  const slug = req.body.slug || name.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');
  const icon = req.file ? req.file.path : null;

  try {
    const result = await pool.query(
      'INSERT INTO categories (name, slug, icon) VALUES ($1, $2, $3) RETURNING *',
      [name, slug, icon]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (icon) deleteFile(icon); 
    res.status(500).json({ error: error.message });
  }
};

// 3. Kategoriyani o'chirish (Rasmi bilan)
const deleteCategory = async (req, res) => {
  const { id } = req.params;
  try {
    const category = await pool.query('SELECT icon FROM categories WHERE id = $1', [id]);
    if (category.rows.length === 0) return res.status(404).json({ message: "Topilmadi" });

    // Rasmni diskdan o'chirish
    if (category.rows[0].icon) {
      deleteFile(category.rows[0].icon);
    }

    await pool.query('DELETE FROM categories WHERE id = $1', [id]);
    res.json({ message: "Kategoriya va uning rasmi o'chirildi" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ... (getAllCategories, createCategory va deleteCategory funksiyalari o'z joyida qoladi)

// 4. Bitta kategoriyani olish
const getCategoryById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM categories WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ message: "Kategoriya topilmadi" });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 5. Kategoriyani tahrirlash (PUT)
const updateCategory = async (req, res) => {
  const { id } = req.params;
  const { name, type } = req.body;
  
  // 1. Yangi slugni generatsiya qilamiz (agar name kelgan bo'lsa)
  let requestedSlug = req.body.slug || (name ? name.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '') : null);
  
  const newIcon = req.file ? req.file.path : null;

  try {
    // 2. Bazadan joriy ma'lumotni olamiz
    const currentCat = await pool.query('SELECT id, icon, name, type, slug FROM categories WHERE id = $1', [id]);
    
    if (currentCat.rows.length === 0) {
      if (newIcon) deleteFile(newIcon);
      return res.status(404).json({ message: "Kategoriya topilmadi" });
    }

    const finalName = name || currentCat.rows[0].name;
    const finalType = type || currentCat.rows[0].type;
    let finalSlug = requestedSlug || currentCat.rows[0].slug;
    let finalIcon = currentCat.rows[0].icon;

    // 3. MUHIM: Slug unikalligini tekshirish
    // Agar slug o'zgargan bo'lsa, u bazada boshqa ID bilan band emasligini ko'ramiz
    if (finalSlug !== currentCat.rows[0].slug) {
      const slugCheck = await pool.query(
        'SELECT id FROM categories WHERE slug = $1 AND id != $2', 
        [finalSlug, id]
      );

      if (slugCheck.rows.length > 0) {
        if (newIcon) deleteFile(newIcon); // Yuklangan rasmni o'chiramiz
        return res.status(400).json({ 
          error: `"${finalSlug}" slugi boshqa kategoriya tomonidan band. Iltimos boshqa nom tanlang.` 
        });
      }
    }

    // 4. Rasm bilan ishlash
    if (newIcon) {
      if (currentCat.rows[0].icon) {
        deleteFile(currentCat.rows[0].icon);
      }
      finalIcon = newIcon;
    }

    // 5. Update
    const result = await pool.query(
      'UPDATE categories SET name=$1, slug=$2, icon=$3, type=$4 WHERE id=$5 RETURNING *',
      [finalName, finalSlug, finalIcon, finalType, id]
    );

    res.json(result.rows[0]);

  } catch (error) {
    if (newIcon) deleteFile(newIcon);
    console.error("PUT Error:", error);
    res.status(500).json({ error: error.code === '23505' ? "Bu slug band!" : error.message });
  }
};

// Export qismini yangilaymiz:
module.exports = { 
  getAllCategories, 
  getCategoryById, 
  createCategory, 
  updateCategory, 
  deleteCategory 
};