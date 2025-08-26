const pool = require('../utils/db');
const { kadamaiContract } = require('../utils/ethers');
const { ethers } = require('ethers');
exports.getDashboard = async (req, res) => {
    if (!req.session.user || req.session.user.role !== 'buyer') {
        return res.redirect('/auth/login');
    }
    try {
        // Fetch all escrows created by this buyer
        // We JOIN with the products table to get the product name
        const [escrows] = await pool.execute(`
            SELECT e.*, p.name as productName 
            FROM escrows e 
            JOIN products p ON e.productId = p.id 
            WHERE e.buyerEmail = ? 
            ORDER BY e.createdAt DESC`,
            [req.session.user.email]
        );

        res.render('buyer-dashboard', {
            title: 'My Dashboard',
            user: req.session.user,
            escrows: escrows // Pass the escrows to the view
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Error fetching dashboard data.");
    }
};

// Show the purchase confirmation page for a single product
exports.getPurchasePage = async (req, res) => {
    if (!req.session.user || req.session.user.role !== 'buyer') {
        return res.redirect('/auth/login');
    }
    try {
        const [rows] = await pool.execute('SELECT * FROM products WHERE id = ?', [req.params.productId]);
        if (rows.length > 0) {
            res.render('purchase-confirmation', { product: rows[0] });
        } else {
            res.status(404).send("Product not found.");
        }
    } catch (error) {
        console.error(error);
        res.status(500).send("Database error.");
    }
};

// Handle the creation of the escrow on the blockchain
exports.createEscrow = async (req, res) => {
    if (!req.session.user || req.session.user.role !== 'buyer') {
        return res.redirect('/auth/login');
    }
    try {
        const { productId } = req.body;
        const [rows] = await pool.execute('SELECT * FROM products WHERE id = ?', [productId]);
        if (rows.length === 0) {
            return res.status(404).send("Product not found.");
        }
        const product = rows[0];

        // Call the smart contract to create the escrow
        const milestones = [20, 40, 40]; // 20%, 40%, 40%
        console.log("Creating escrow on blockchain...");
        const tx = await kadamaiContract.createEscrow(
            process.env.DEMO_BUYER_ADDRESS,
            process.env.DEMO_ARTISAN_ADDRESS,
            milestones
        );
        const receipt = await tx.wait(); // Wait for the transaction to be mined
        console.log(`Transaction successful with hash: ${receipt.hash}`);

        // Find the EscrowCreated event in the transaction logs to get the escrowId
        const escrowCreatedEvent = receipt.logs.find(log => {
            try {
                const parsedLog = kadamaiContract.interface.parseLog(log);
                return parsedLog && parsedLog.name === "EscrowCreated";
            } catch (error) {
                return false;
            }
        });

        if (!escrowCreatedEvent) {
            throw new Error("EscrowCreated event not found in transaction receipt.");
        }

        const escrowId = Number(escrowCreatedEvent.args[0]);
        console.log(`Escrow created with ID: ${escrowId}`);

        // Save the escrow details to our database
        await pool.execute(
            'INSERT INTO escrows (id, productId, buyerEmail, artisanEmail, totalAmount) VALUES (?, ?, ?, ?, ?)',
            [escrowId, product.id, req.session.user.email, product.artisanEmail, product.price]
        );

        // For now, redirect to a new escrow status page (which we'll build next)
        res.redirect(`/escrow/${escrowId}`);

    } catch (error) {
        console.error("Error creating escrow:", error);
        res.status(500).send("Failed to create escrow.");
    }
};