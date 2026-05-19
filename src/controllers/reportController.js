const pool = require('../config/db');

const getSalesReport = async (req, res) => {
    try {
        const query = `
            SELECT 
                o.id as order_id,
                o.customer_name,
                o.total_amount,
                o.status,
                o.created_at,
                u.full_name as referrer_name,
                r.commission_amount
            FROM orders o
            LEFT JOIN referrals r ON o.id = r.referred_order_id
            LEFT JOIN users u ON r.referrer_id = u.id
            WHERE o.status = 'completed'  -- FAQAT SOTILGANLARNI FILTRLASH
            ORDER BY o.created_at DESC
        `;
        const result = await pool.query(query);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Report Error:', error.message);
        res.status(500).json({ error: "Hisobotni shakllantirishda xatolik" });
    }
};

module.exports = { getSalesReport };