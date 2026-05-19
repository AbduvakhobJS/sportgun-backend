const pool = require('../config/db');
const axios = require('axios'); // Telegram API uchun kerak

// 1. Barcha buyurtmalarni olish
const getAllOrders = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};




const createOrder = async (req, res) => {
  const { customer_name, phone_number, items, user_id, total_amount, referrer_id } = req.body;

  // Tranzaksiya uchun client obyekti
  const client = await pool.connect();

  try {
    await client.query('BEGIN'); // Tranzaksiyani boshlash

    // 1. Buyurtmani bazaga saqlash (Sizdagi kod)
    const result = await client.query(
      'INSERT INTO orders (customer_name, phone_number, total_amount, status, user_id, items) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [customer_name, phone_number, total_amount || 0, 'pending', user_id || null, JSON.stringify(items)]
    );
    const newOrder = result.rows[0];

    // 2. REFERALNI ALOHIDA JADVALGA YOZISH
    // Agar referrer_id kelsa va u foydalanuvchining o'z IDsi bo'lmasa
    if (referrer_id && Number(referrer_id) !== Number(user_id)) {
      await client.query(
        'INSERT INTO referrals (referrer_id, referred_order_id, status) VALUES ($1, $2, $3)',
        [referrer_id, newOrder.id, 'pending']
      );
    }

    await client.query('COMMIT'); // Hamma amallarni tasdiqlash

    // 3. Telegram sozlamalari (Sizdagi kod)
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (botToken && chatId) {
      const productList = Array.isArray(items) 
        ? items.map(i => `🔹 ${i.name} (x${i.quantity || 1})`).join('\n')
        : "Ro'yxat bo'sh";

      const message = `
📩 **YANGI ZAYAVKA (SAYTDAN)**
━━━━━━━━━━━━━━
🆔 **Zayavka ID:** #${newOrder.id}
👤 **Mijoz:** ${customer_name}
📞 **Telefon:** ${phone_number}
💰 **Jami summa:** ${Number(total_amount).toLocaleString()} UZS
${referrer_id ? `🔗 **Hamkor orqali:** ID #${referrer_id}` : '🌐 **To\'g\'ridan-to\'g\'ri keldi**'}

📦 **Mahsulotlar:**
${productList}
━━━━━━━━━━━━━━
🕒 **Vaqt:** ${new Date().toLocaleString('uz-UZ')}
      `;

      await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown'
      });
    }

    res.status(201).json(newOrder);
  } catch (error) {
    await client.query('ROLLBACK'); // Xato bo'lsa orqaga qaytarish
    console.error('Xatolik:', error.message);
    res.status(500).json({ error: error.message });
  } finally {
    client.release(); // Bazaga ulanishni bo'shatish
  }
};

// Admin panel uchun barcha referallarni olish
const getReferralsReport = async (req, res) => {
  try {
    const query = `
      SELECT 
        r.id as referral_id,
        u.full_name as hamkor_ismi,
        u.phone_number as hamkor_teli,
        o.id as buyurtma_id,
        o.customer_name as mijoz_ismi,
        o.total_amount as summa,
        o.status as buyurtma_holati,
        r.status as referal_statusi,
        r.created_at as sana
      FROM referrals r
      JOIN users u ON r.referrer_id = u.id
      JOIN orders o ON r.referred_order_id = o.id
      ORDER BY r.created_at DESC
    `;
    
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    console.error('Referral report error:', error.message);
    res.status(500).json({ error: "Ma'lumotlarni yuklashda xatolik" });
  }
};


// 3. Buyurtma holatini yangilash
const updateOrderStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const result = await pool.query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: "Buyurtma topilmadi" });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 4. Buyurtmani o'chirish
const deleteOrder = async (req, res) => {
    const { id } = req.params;
    
    // Klientni ulaymiz (Tranzaksiya uchun shart)
    const client = await pool.connect();

    try {
        // Tranzaksiyani boshlash
        await client.query('BEGIN');

        // 1. Birinchi navbatda referallar jadvalidan ushbu buyurtma bilan bog'liq qatorni o'chiramiz
        await client.query('DELETE FROM referrals WHERE referred_order_id = $1', [id]);

        // 2. Endi asosiy buyurtmani o'chirsak bo'ladi
        const deleteResult = await client.query('DELETE FROM orders WHERE id = $1', [id]);

        if (deleteResult.rowCount === 0) {
            await client.query('ROLLBACK'); // Agar order topilmasa, orqaga qaytaramiz
            return res.status(404).json({ error: "Buyurtma topilmadi" });
        }

        // Hammasi muvaffaqiyatli bo'lsa, bazaga tasdiqlaymiz
        await client.query('COMMIT');
        
        res.status(200).json({ message: "Buyurtma va unga bog'liq referal ma'lumotlari o'chirildi" });

    } catch (error) {
        // Xatolik bo'lsa, barcha amallarni bekor qilamiz (ROLLBACK)
        await client.query('ROLLBACK');
        console.error("O'chirishda xato:", error.message);
        res.status(500).json({ error: "Serverda xatolik yuz berdi" });
    } finally {
        // Ulanishni bo'shatamiz
        client.release();
    }
};

// 5. Foydalanuvchining shaxsiy buyurtmalarini olish
const getUserOrders = async (req, res) => {
  const { userId } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Xatolik:', error.message);
    res.status(500).json({ error: error.message });
  }
};

module.exports = { 
  createOrder, 
  getAllOrders, 
  updateOrderStatus, 
  deleteOrder, 
  getUserOrders ,
  getReferralsReport
};