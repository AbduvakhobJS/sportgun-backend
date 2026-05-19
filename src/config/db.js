const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Ulanishni tekshirish
pool.connect((err, client, release) => {
  if (err) {
    return console.error('Bazaga ulanishda xato:', err.stack);
  }
  console.log('PostgreSQL (sportgun) muvaffaqiyatli ulandi');
  release();
});

module.exports = {pool, query: (text, params) => pool.query(text, params),};