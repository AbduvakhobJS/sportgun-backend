const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const login = async (req, res) => {
  const { username, password } = req.body;

  try {
    const result = await pool.query('SELECT * FROM admins WHERE username = $1', [username]);
    const admin = result.rows[0];

    if (!admin) return res.status(401).json({ message: "Admin topilmadi" });
    
    console.log("Kiritilgan parol:", password);
    console.log("Bazadagi hash:", admin.password_hash);

    const isMatch = await bcrypt.compare(password, admin.password_hash);
    console.log("Natija:", isMatch);
    if (!isMatch) return res.status(401).json({ message: "Parol noto'g'ri" });

    // JWT Token yasash
    const token = jwt.sign({ id: admin.id }, process.env.JWT_SECRET || 'secret', { expiresIn: '1d' });

    res.json({ token, username: admin.username });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// User Registratsiya
const userRegister = async (req, res) => {
  const { full_name, phone_number, password } = req.body;
  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const result = await pool.query(
      'INSERT INTO users (full_name, phone_number, password) VALUES ($1, $2, $3) RETURNING id, full_name',
      [full_name, phone_number, hashedPassword]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Xatolik: Raqam band bo'lishi mumkin" });
  }
};

// User Login
const userLogin = async (req, res) => {
  const { phone_number, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE phone_number = $1', [phone_number]);
    const user = result.rows[0];

    if (!user) return res.status(401).json({ message: "Mijoz topilmadi" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: "Parol xato" });

    const token = jwt.sign({ id: user.id, role: 'user' }, process.env.JWT_SECRET || 'secret');
    res.json({ token, user: { id: user.id, full_name: user.full_name, phone_number: user.phone_number } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { login, userRegister, userLogin };