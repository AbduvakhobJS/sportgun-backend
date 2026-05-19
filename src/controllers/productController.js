const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

// Faylni o'chirish uchun yordamchi funksiya
const deleteFiles = (filePaths) => {
  if (!filePaths || !Array.isArray(filePaths)) return;
  
  filePaths.forEach((filePath) => {
    // filePath odatda 'uploads/123-img.jpg' ko'rinishida bo'ladi
    const fullPath = path.join(__dirname, '../../', filePath);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch (err) {
        console.error(`Faylni o'chirishda xato (${filePath}):`, err);
      }
    }
  });
};

// 1. Barcha mahsulotlarni olish
const getAllProducts = async (req, res) => {
  try {
    const query = `
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id 
      ORDER BY p.id ASC
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 2. Bitta mahsulotni ID bo'yicha olish
const getProductById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = $1', 
      [id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: "Topilmadi" });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 3. Mahsulot qo'shish (POST)
const createProduct = async (req, res) => {
  const { 
    name, brand, category_id, price, fps, 
    weight, material, gearbox, length, description 
  } = req.body;
  
  const images = req.files ? req.files.map(file => file.path) : [];

  // --- MA'LUMOTLARNI TOZALASH (SANATIZATION) ---
  // Raqamli maydonlar bo'sh bo'lsa (general toifasida bo'sh keladi), 
  // ularni 0 yoki null ga o'zgartiramiz
  const cleanPrice = (price && price !== "") ? parseInt(price) : 0;
  const cleanFps = (fps && fps !== "") ? parseInt(fps) : 0; // Bo'sh bo'lsa 0 ketadi
  const cleanCategoryId = (category_id && category_id !== "") ? parseInt(category_id) : null;

  // Matnli maydonlar bo'sh bo'lsa, null yuboramiz (Postgres "" dan ko'ra null ni yaxshi ko'radi)
  const cleanWeight = (weight && weight !== "") ? weight : null;
  const cleanMaterial = (material && material !== "") ? material : null;
  const cleanGearbox = (gearbox && gearbox !== "") ? gearbox : null;
  const cleanLength = (length && length !== "") ? length : null;
  const cleanBrand = (brand && brand !== "") ? brand : null;

  try {
    const result = await pool.query(
      `INSERT INTO products (
        name, brand, category_id, price, fps, 
        weight, material, gearbox, length, description, 
        images, stock_status
      ) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [
        name, 
        cleanBrand, 
        cleanCategoryId, 
        cleanPrice, 
        cleanFps, 
        cleanWeight, 
        cleanMaterial, 
        cleanGearbox, 
        cleanLength, 
        description || null, 
        images, 
        true
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (images.length > 0) deleteFiles(images);
    console.error("DETALLI XATO:", error.message);
    res.status(500).json({ error: error.message });
  }
};

// 4. Mahsulotni tahrirlash (PUT)
const updateProduct = async (req, res) => {
  const { id } = req.params;
  const { 
    name, brand, category_id, price, fps, 
    weight, material, gearbox, length, description, stock_status 
  } = req.body;
  
  // Yangi yuklangan rasmlar (agar bo'lsa)
  const newImages = req.files && req.files.length > 0 ? req.files.map(file => file.path) : null;

  try {
    // 1. Bazadagi joriy ma'lumotlarni tekshirish
    const oldProduct = await pool.query('SELECT images, stock_status FROM products WHERE id = $1', [id]);
    
    if (oldProduct.rows.length === 0) {
      if (newImages) deleteFiles(newImages);
      return res.status(404).json({ message: "Mahsulot topilmadi" });
    }

    // 2. RAQAMLI MAYDONLARNI TOZALASH
    const cleanPrice = (price && price !== "") ? parseInt(price) : 0;
    const cleanFps = (fps && fps !== "") ? parseInt(fps) : 0;
    const cleanCategoryId = (category_id && category_id !== "") ? parseInt(category_id) : null;

    // 3. MATNLI MAYDONLARNI TOZALASH
    const cleanWeight = (weight && weight !== "") ? weight : null;
    const cleanMaterial = (material && material !== "") ? material : null;
    const cleanGearbox = (gearbox && gearbox !== "") ? gearbox : null;
    const cleanLength = (length && length !== "") ? length : null;
    const cleanBrand = (brand && brand !== "") ? brand : null;
    
    // BU YERDA XATO BOR EDI: oldData o'rniga oldProduct ishlatilishi kerak
    const finalStatus = stock_status !== undefined ? stock_status : oldProduct.rows[0].stock_status;

    let finalImages = oldProduct.rows[0].images;

    // 4. Rasm yangilanishi logikasi
    if (newImages) {
      // Eskisini o'chiramiz (agar mavjud bo'lsa)
      if (oldProduct.rows[0].images && oldProduct.rows[0].images.length > 0) {
        deleteFiles(oldProduct.rows[0].images);
      }
      finalImages = newImages;
    }

    // 5. YAKUNIY SQL SO'ROVI
    const result = await pool.query(
      `UPDATE products SET 
        name=$1, brand=$2, category_id=$3, price=$4, fps=$5, 
        weight=$6, material=$7, gearbox=$8, length=$9, 
        description=$10, images=$11, stock_status=$12 
       WHERE id=$13 RETURNING *`,
      [
        name, 
        cleanBrand, 
        cleanCategoryId, 
        cleanPrice, 
        cleanFps, 
        cleanWeight, 
        cleanMaterial, 
        cleanGearbox, 
        cleanLength, 
        description || null, 
        finalImages, 
        finalStatus,
        id
      ]
    );

    res.json(result.rows[0]);

  } catch (error) {
    if (newImages) deleteFiles(newImages);
    console.error("UPDATE ERROR:", error.message);
    res.status(500).json({ error: error.message });
  }
};
// 5. Mahsulotni o'chirish (DELETE)
const deleteProduct = async (req, res) => {
  const { id } = req.params;
  try {
    // 1. Avval rasmlar ro'yxatini olamiz
    const product = await pool.query('SELECT images FROM products WHERE id = $1', [id]);
    
    if (product.rows.length === 0) return res.status(404).json({ message: "Topilmadi" });

    // 2. Bazadan o'chiramiz
    const deletedProduct = await pool.query('DELETE FROM products WHERE id = $1 RETURNING *', [id]);

    // 3. Agar bazadan o'chgan bo'lsa, rasmlarni diskdan o'chiramiz
    if (product.rows[0].images) {
      deleteFiles(product.rows[0].images);
    }

    res.json({ message: "Mahsulot va uning rasmlari o'chirildi", deleted: deletedProduct.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { 
  getAllProducts, 
  getProductById, 
  createProduct, 
  updateProduct, 
  deleteProduct 
};