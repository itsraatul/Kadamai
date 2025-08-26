const pool = require('../utils/db');

// Display a single product's detail page
exports.getProductPage = async (req, res) => {
    try {
        const productId = req.params.id;

        // Fetch the product and the artisan's details using a JOIN
        const [rows] = await pool.execute(`
            SELECT p.*, u.email as artisanEmail 
            FROM products p 
            JOIN users u ON p.userId = u.id 
            WHERE p.id = ?`,
            [productId]
        );

        if (rows.length === 0) {
            return res.status(404).send("Product not found.");
        }

        res.render('product-detail', {
            title: rows[0].name,
            product: rows[0],
            user: req.session.user // Pass session user for the header
        });

    } catch (error) {
        console.error("Error fetching product details:", error);
        res.status(500).send("Database error.");
    }
};