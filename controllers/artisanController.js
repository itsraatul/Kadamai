const pool = require('../utils/db');
const fs = require('fs'); // Require the file system module for deleting images
const path = require('path');

exports.getDashboard = async (req, res) => {
    if (!req.session.user || req.session.user.role !== 'artisan') {
        return res.redirect('/auth/login');
    }
    try {
        const userId = req.session.user.id;
        const userEmail = req.session.user.email;

        // Query 1: Get all products listed by this artisan
        const [products] = await pool.execute(
            'SELECT * FROM products WHERE userId = ? ORDER BY createdAt DESC',
            [userId]
        );

        // Query 2: Get all escrows related to this artisan
        const [escrows] = await pool.execute(
            'SELECT * FROM escrows WHERE artisanEmail = ? ORDER BY createdAt DESC',
            [userEmail]
        );
        
        // Query 3: Calculate analytics
        const [stats] = await pool.execute(`
            SELECT 
                (SELECT COUNT(*) FROM products WHERE userId = ?) as totalProducts,
                (SELECT COUNT(*) FROM escrows WHERE artisanEmail = ? AND status != 'Completed') as activeEscrows,
                (SELECT SUM(totalAmount) FROM escrows WHERE artisanEmail = ? AND status = 'Completed') as totalEarnings
        `, [userId, userEmail, userEmail]);

        res.render('artisan-dashboard', {
            title: 'Artisan Dashboard',
            user: req.session.user,
            products: products,
            escrows: escrows,
            stats: stats[0] // Pass the calculated stats to the view
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Error fetching dashboard data.");
    }
};


exports.createProduct = async (req, res) => {
    if (!req.session.user || req.session.user.role !== 'artisan') {
        return res.redirect('/auth/login');
    }

    const { name, description, price } = req.body;
    const userId = req.session.user.id;
    const artisanEmail = req.session.user.email;

    // Multer makes the file available at req.file
    if (!req.file) {
        // Handle error if no file was uploaded
        return res.status(400).send('Please upload an image.');
    }

    // We need to store a web-accessible path, e.g., /uploads/filename.jpg
    const imageUrl = '/uploads/' + req.file.filename;

    try {
        await pool.execute(
            'INSERT INTO products (userId, name, description, price, imageUrl, artisanEmail) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, name, description, price, imageUrl, artisanEmail]
        );
        console.log(`Product created by user ID: ${userId} with image ${imageUrl}`);
        res.redirect('/artisan/dashboard');
    } catch (error) {
        console.error(error);
        res.status(500).send("Error saving product to database.");
    }
};

exports.getEditProductPage = async (req, res) => {
    try {
        const [rows] = await pool.execute(
            'SELECT * FROM products WHERE id = ? AND userId = ?',
            [req.params.id, req.session.user.id]
        );
        if (rows.length === 0) {
            return res.status(404).send("Product not found or you don't have permission to edit it.");
        }
        res.render('edit-product', { product: rows[0], user: req.session.user });
    } catch (error) {
        console.error(error);
        res.status(500).send("Server error.");
    }
};

// NEW: Handle the product update
exports.updateProduct = async (req, res) => {
    try {
        const { name, description, price } = req.body;
        const productId = req.params.id;
        const userId = req.session.user.id;

        // First, get the existing product to check ownership and get old image URL
        const [products] = await pool.execute('SELECT * FROM products WHERE id = ? AND userId = ?', [productId, userId]);
        if (products.length === 0) { return res.status(403).send("Unauthorized."); }

        let imageUrl = products[0].imageUrl;
        if (req.file) {
            // If a new file is uploaded, update the imageUrl
            imageUrl = '/uploads/' + req.file.filename;
            // Optional: Delete the old image file
            const oldImagePath = path.join(__dirname, '..', 'public', products[0].imageUrl);
            fs.unlink(oldImagePath, (err) => {
                if (err) console.error("Error deleting old image:", err);
            });
        }

        await pool.execute(
            'UPDATE products SET name = ?, description = ?, price = ?, imageUrl = ? WHERE id = ?',
            [name, description, price, imageUrl, productId]
        );

        req.flash('success_msg', 'Product updated successfully!');
        res.redirect('/artisan/dashboard');
    } catch (error) {
        console.error(error);
        res.status(500).send("Error updating product.");
    }
};

// NEW: Handle deleting a product
exports.deleteProduct = async (req, res) => {
    try {
        const productId = req.params.id;
        const userId = req.session.user.id;

        // Get the product to check ownership and get the image URL to delete the file
        const [products] = await pool.execute('SELECT * FROM products WHERE id = ? AND userId = ?', [productId, userId]);
        if (products.length === 0) { return res.status(403).send("Unauthorized."); }

        // Delete the image file from the server
        const imagePath = path.join(__dirname, '..', 'public', products[0].imageUrl);
        fs.unlink(imagePath, (err) => {
            if (err) console.error("Could not delete image file:", err);
        });

        // Delete the product from the database
        await pool.execute('DELETE FROM products WHERE id = ?', [productId]);

        req.flash('success_msg', 'Product deleted successfully!');
        res.redirect('/artisan/dashboard');
    } catch (error) {
        console.error(error);
        res.status(500).send("Error deleting product.");
    }
};