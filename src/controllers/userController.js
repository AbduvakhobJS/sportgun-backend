const pool = require('../config/db');

// 1. Barcha foydalanuvchilarni olish (Faqat o'chirilmaganlarini)
const getAllUsers = async (req, res) => {
    try {
        const query = `
            SELECT id, full_name, phone_number, is_affiliate, created_at 
            FROM users 
            WHERE is_deleted = false -- ✅ Faqat faol foydalanuvchilarni olamiz
            ORDER BY id DESC
        `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('GetAllUsers Error:', error.message);
        res.status(500).json({ error: "Foydalanuvchilarni yuklashda xatolik yuz berdi" });
    }
};

// 2. Foydalanuvchini hamkorlik holatini o'zgartirish
const toggleAffiliateStatus = async (req, res) => {
    const { userId } = req.body;

    try {
        // Hamkorlik holatini tekshirganda ham uning o'chirilmaganiga ishonch hosil qilamiz
        const userCheck = await pool.query(
            'SELECT is_affiliate FROM users WHERE id = $1 AND is_deleted = false', 
            [userId]
        );
        
        if (userCheck.rowCount === 0) {
            return res.status(404).json({ error: "Foydalanuvchi topilmadi yoki o'chirilgan" });
        }

        const newStatus = !userCheck.rows[0].is_affiliate;

        const result = await pool.query(
            'UPDATE users SET is_affiliate = $1 WHERE id = $2 RETURNING id, full_name, is_affiliate',
            [newStatus, userId]
        );

        res.status(200).json({
            message: newStatus ? "Hamkor etib tayinlandi" : "Hamkorlik bekor qilindi",
            user: result.rows[0]
        });
    } catch (error) {
        console.error('ToggleAffiliate Error:', error.message);
        res.status(500).json({ error: "Server xatosi" });
    }
};

// 3. Foydalanuvchini o'chirish (Soft Delete - Xavfsiz usul)
const deleteUser = async (req, res) => {
    const { id } = req.params;

    try {
        // Avval foydalanuvchi bazada faol holatdami yoki yo'qmi tekshiramiz
        const userCheck = await pool.query(
            'SELECT id FROM users WHERE id = $1 AND is_deleted = false', 
            [id]
        );
        
        if (userCheck.rowCount === 0) {
            return res.status(404).json({ error: "Foydalanuvchi topilmadi yoki allaqachon o'chirilgan" });
        }

        // ✅ DELETE o'rniga UPDATE ishlatamiz. Ma'lumot o'chmaydi, shunchaki yashiriladi.
        // Bu orqali "referrals" yoki "orders" jadvallaridagi Foreign Key xatoligi mutlaqo yo'qoladi.
        await pool.query('UPDATE users SET is_deleted = true WHERE id = $1', [id]);

        res.status(200).json({ 
            message: "Foydalanuvchi muvaffaqiyatli o'chirildi",
            deletedId: id 
        });
    } catch (error) {
        console.error('DeleteUser Error:', error.message);
        res.status(500).json({ error: "Foydalanuvchini o'chirishda server xatosi yuz berdi" });
    }
};

module.exports = {
    getAllUsers,
    toggleAffiliateStatus,
    deleteUser
};