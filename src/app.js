const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path'); // Buni qo'shing
require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const userRoutes = require('./routes/userRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();

// Middlewares
// Helmet'ni rasmlarni bloklamasligi uchun biroz yumshatamiz
app.use(helmet({
  crossOriginResourcePolicy: false,
}));

app.use(morgan('dev'));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- MANA SHU QATOR RASMLARNI KO'RSATISH UCHUN SHART ---
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// ------------------------------------------------------

// Routes
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/blogs', require('./routes/blogRoutes'));
app.use('/api/auth', authRoutes);
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/referrals', require('./routes/refRoutes'));
app.use('/api/reports', reportRoutes);
app.use('/api/billz', require('./routes/billzRoutes'));


const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server http://localhost:${PORT} da ishladi`);
});