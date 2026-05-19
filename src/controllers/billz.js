const axios = require('axios');
const db = require('../config/db');
require('dotenv').config();

let accessToken = null;
let tokenExpiry = null;

/**
 * 1. Billz Token olish va Kesh xotirada saqlash
 */
const getBillzToken = async () => {
    if (accessToken && tokenExpiry && Date.now() < tokenExpiry) {
        return accessToken;
    }

    try {
        console.log("🔑 Billz: Yangi Access Token olinmoqda...");
        const response = await axios.post('https://api-admin.billz.ai/v1/auth/login', {
            secret_token: process.env.BILLZ_SECRET_TOKEN
        });

        accessToken = response.data.data.access_token;
        tokenExpiry = Date.now() + (14 * 60 * 1000); // 14 daqiqa keshda saqlash

        return accessToken;
    } catch (error) {
        console.error("❌ Login Xatosi:", error.response?.data || error.message);
        throw new Error("Billz tizimiga ulanib bo'lmadi (Token Error).");
    }
};

/**
 * 2. Kategoriyalarni sinxronizatsiya qilish
 */
const syncCategoriesToDB = async () => {
    const client = await db.pool.connect();
    try {
        const token = await getBillzToken();
        const response = await axios.get(`${process.env.BILLZ_API_URL}/category`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        const categories = response.data.categories || response.data || [];

        await client.query('BEGIN');
        for (const cat of categories) {
            let baseSlug = cat.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)+/g, '');

            const uniqueSlug = `${baseSlug}-${cat.id.slice(-4)}`;

            const query = `
                INSERT INTO categories (billz_id, name, slug)
                VALUES ($1, $2, $3)
                ON CONFLICT (billz_id) DO UPDATE SET 
                    name = EXCLUDED.name,
                    slug = EXCLUDED.slug;
            `;
            await client.query(query, [cat.id, cat.name, uniqueSlug]);
        }
        await client.query('COMMIT');
        console.log("✅ Kategoriyalar muvaffaqiyatli sync qilindi.");
    } catch (error) {
        if (client) await client.query('ROLLBACK');
        console.error("❌ Category Sync Error:", error.message);
        throw error;
    } finally {
        client.release();
    }
};

/**
 * 3. BARCHA mahsulotlarni Billz API'dan olish (Pagination Muammosi Yechimi)
 */
const getProducts = async () => {
    try {
        const token = await getBillzToken();
        let allProducts = [];
        let page = 1;
        let hasMore = true;
        const limit = 50;

        console.log("📦 Billz API'dan barcha mahsulotlarni yuklash boshlandi...");

        while (hasMore) {
            console.log(`Sahifa ${page} yuklanmoqda...`);
            const response = await axios.get(`${process.env.BILLZ_API_URL}/products`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'accept': 'application/json'
                },
                params: { limit, page }
            });

            const products = response.data.products || [];
            
            if (products.length === 0) {
                hasMore = false;
            } else {
                allProducts = allProducts.concat(products);
                // Agar kelgan mahsulotlar soni limitdan kam bo'lsa, demak bu oxirgi sahifa
                if (products.length < limit) {
                    hasMore = false;
                } else {
                    page++;
                }
            }
        }

        console.log(`✅ Billz API'dan jami ${allProducts.length} ta mahsulot yuklab olindi.`);
        return allProducts;
    } catch (error) {
        console.error("❌ Products Yuklash Xatosi:", error.response?.data || error.message);
        throw error;
    }
};

/**
 * 4. Mahsulotlarni PostgreSQL bazasiga yozish
 */
const syncProductsToDB = async (products) => {
    if (!products || products.length === 0) {
        return { success: true, count: 0 };
    }

    const client = await db.pool.connect(); 
    try {
        await client.query('BEGIN');

        for (const item of products) {
            const retailPrice = item.shop_prices?.[0]?.retail_price || 0;
            const currentStock = item.shop_measurement_values?.[0]?.active_measurement_value || 0;

            // Rasmlar massivini toza matnli massiv (`text[]`) holatiga keltirish
            const photosArray = (item.photos && item.photos.length > 0)
                ? item.photos.map(p => String(p.photo_url))
                : [item.main_image_url_full].filter(Boolean).map(String);

            const query = `
                INSERT INTO products (
                    billz_id, name, barcode, price, quantity, 
                    images, brand_name, description, updated_at, stock_status,
                    category_id
                ) 
                VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                    (SELECT id FROM categories WHERE billz_id = $11 LIMIT 1)
                ) 
                ON CONFLICT (billz_id) DO UPDATE SET
                    name = EXCLUDED.name,
                    barcode = EXCLUDED.barcode,
                    price = EXCLUDED.price,
                    quantity = EXCLUDED.quantity,
                    images = EXCLUDED.images,
                    brand_name = EXCLUDED.brand_name,
                    description = EXCLUDED.description,
                    updated_at = EXCLUDED.updated_at,
                    category_id = EXCLUDED.category_id,
                    stock_status = (EXCLUDED.quantity > 0);
            `;

            const values = [
                item.id,                                 // $1
                item.name,                               // $2
                item.barcode || null,                    // $3 (bo'sh bo'lsa null)
                retailPrice,                             // $4
                currentStock,                            // $5
                photosArray,                             // $6 -> node-postgres text[] massivini o'zi taniydi
                item.brand_name || '',                   // $7
                item.description || '',                  // $8
                item.updated_at ? new Date(item.updated_at) : new Date(), // $9
                currentStock > 0,                        // $10
                item.category_id                         // $11
            ];

            await client.query(query, values);
        }

        await client.query('COMMIT');
        console.log(`✅ ${products.length} ta mahsulot bazada yangilandi.`);
        return { success: true, count: products.length };
    } catch (error) {
        if (client) await client.query('ROLLBACK');
        console.error("❌ PostgreSQL Sync Error:", error);
        throw error;
    } finally {
        client.release();
    }
};

module.exports = { 
    getBillzToken, 
    getProducts, 
    syncProductsToDB, 
    syncCategoriesToDB 
};