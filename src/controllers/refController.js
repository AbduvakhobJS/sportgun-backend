const pool = require('../config/db');


// Foydalanuvchini hamkor sifatida ro'yxatdan o'tkazish
const createAffiliate = async (req, res) => {
    const { userId } = req.body; // Admin tanlagan user ID

    try {
        // 1. Userni bazada hamkor sifatida belgilash
        const result = await pool.query(
            'UPDATE users SET is_affiliate = true WHERE id = $1 RETURNING id, full_name',
            [userId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Foydalanuvchi topilmadi" });
        }

        const user = result.rows[0];

        // 2. Havolani yasash (Link yasash qismi aslida frontendda ham bo'ladi, 
        // lekin backenddan tayyor holda yuborish xavfsizroq)
        const mainSiteUrl = process.env.FRONTEND_URL || "https://sportgun.uz";
        const referralLink = `${mainSiteUrl}/?ref=${user.id}`;

        res.status(200).json({
            message: "Foydalanuvchi muvaffaqiyatli hamkorga aylantirildi",
            affiliate: {
                id: user.id,
                name: user.full_name,
                link: referralLink
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
// 1. Admin uchun: Barcha referal zayavkalarni ko'rish
const getAllReferrals = async (req, res) => {
    try {
       const query = `
                SELECT 
                    u.id as referrer_id,
                    u.full_name as referrer_name,
                    u.is_affiliate,
                    COUNT(r.id) as total_customers,        -- Mijozlar soni
                    SUM(o.total_amount) as total_sales     -- Jami savdo summasi
                FROM users u
                LEFT JOIN referrals r ON u.id = r.referrer_id
                LEFT JOIN orders o ON r.referred_order_id = o.id AND o.status = 'completed'
                WHERE u.is_affiliate = true              -- FAQAT HAMKORLARNI CHIQARISH
                GROUP BY u.id, u.full_name, u.is_affiliate
                ORDER BY total_sales DESC NULLS LAST;
                `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('GetAllReferrals Error:', error.message);
        res.status(500).json({ error: "Server xatosi" });
    }
};

// 2. Admin uchun: Hamkorlar ro'yxati (Kim qancha odam olib kelgan)
const getReferrerStats = async (req, res) => {
    try {
        const query = `
            SELECT 
                u.id, 
                u.full_name, 
                u.phone_number,
                COUNT(r.id) as total_orders,
                SUM(CASE WHEN r.status = 'completed' THEN r.commission_amount ELSE 0 END) as earned_money
            FROM users u
            LEFT JOIN referrals r ON u.id = r.referrer_id
            WHERE u.is_affiliate = true
            GROUP BY u.id
        `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// 3. Admin uchun: Referal statusini o'zgartirish (Masalan, komissiya to'langanini tasdiqlash)
const updateReferralStatus = async (req, res) => {
    const { id } = req.params;
    const { status, commission_amount } = req.body;
    try {
        await pool.query(
            'UPDATE referrals SET status = $1, commission_amount = $2 WHERE id = $3',
            [status, commission_amount, id]
        );
        res.status(200).json({ message: "Referal yangilandi" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getAllReferrals,
    getReferrerStats,
    updateReferralStatus,
    createAffiliate
};