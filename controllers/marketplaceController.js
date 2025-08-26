const pool = require('../utils/db');

// Display all products on the public marketplace page
exports.getMarketplace = async (req, res) => {
    try {
        // Use a JOIN to get the artisan's email along with the product info
        const [products] = await pool.execute(`
            SELECT p.*, u.email as artisanEmail 
            FROM products p 
            JOIN users u ON p.userId = u.id 
            ORDER BY p.createdAt DESC
        `);
        res.render('marketplace', {
            title: 'Marketplace',
            products: products,
            user: req.session.user || null // Pass user session if it exists
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Error fetching products from database.");
    }
};