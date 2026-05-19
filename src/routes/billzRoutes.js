const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authMiddleware'); // Token tekshirish uchun
const { 
    syncCategoriesToDB, 
    getProducts, 
    syncProductsToDB 
} = require("../controllers/billz");

// 👉 MANZIL: /api/billz/sync
router.get('/sync', async (req, res) => {
    // Agar mahsulotlar juda ko'p bo'lsa, Node.js so'rovni vaqtidan oldin uzib qo'ymasligi uchun 15 daqiqa vaqt beramiz
    req.setTimeout(15 * 60 * 1000); 

    try {
        console.log("=== BILLZ SINXRONIZATSIYASI BOSHLANDI ===");

        // 1. Avval kategoriyalarni yangilaymiz (Foreign Key xatoligi bo'lmasligi uchun)
        console.log("1/3: Kategoriyalar yangilanmoqda...");
        await syncCategoriesToDB();

        // 2. Keyin barcha sahifalardagi mahsulotlarni Billz API'dan olamiz
        console.log("2/3: Billz tizimidan mahsulotlar yuklab olinmoqda...");
        const products = await getProducts(); 

        // 3. Mahsulotlarni bazaga yozamiz/yangilaymiz
        console.log(`3/3: ${products?.length || 0} ta mahsulot bazaga yozilmoqda...`);
        const report = await syncProductsToDB(products); 

        console.log("=== SINXRONIZATSIYA MUVAFFAQIYATLI YAKUNLANDI ===");

        res.json({
            status: "success",
            message: "Kategoriyalar va barcha mahsulotlar muvaffaqiyatli yangilandi",
            data: report
        });

    } catch (err) {
        console.error("Global Sync Error:", err);
        // Frontend'dagi Swal.fire o'qiy olishi uchun xatolikni aniq formatda qaytaramiz
        res.status(500).json({ 
            error: err.message || "Sinxronizatsiya jarayonida kutilmagan xatolik yuz berdi!" 
        });
    }
});

module.exports = router;