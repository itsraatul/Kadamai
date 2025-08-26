const pool = require('../utils/db');
const { kadamaiContract } = require('../utils/ethers');
const { contractAddress, contractABI } = require('../utils/contract');

const escrowStateMap = { 0: 'Created', 1: 'Funded', 2: 'In Progress', 3: 'Completed', 4: 'Disputed' };

exports.getEscrowPage = async (req, res) => {
    if (!req.session.user) { return res.redirect('/auth/login'); }
    try {
        const { escrowId } = req.params;

        // 1. Fetch main escrow and product data from our database
        const [rows] = await pool.execute(
            `SELECT e.*, p.name as productName, p.description as productDescription 
             FROM escrows e JOIN products p ON e.productId = p.id WHERE e.id = ?`,
            [escrowId]
        );
        if (rows.length === 0) { return res.status(404).send('Escrow not found.'); }
        const dbData = rows[0];

        // 2. Fetch the latest on-chain data from the smart contract
        const onChainData = await kadamaiContract.escrows(escrowId);

        // 3. Fetch updates in chronological order (oldest first) to determine progress
        const [updates] = await pool.execute(
            'SELECT * FROM order_updates WHERE escrowId = ? ORDER BY createdAt ASC',
            [escrowId]
        );

        // 4. NEW: Determine the current fulfillment step based on past updates
        let fulfillmentStep = 'funded'; // This is the default step for a funded escrow
        if (updates.some(u => u.updateText.includes('packed'))) {
            fulfillmentStep = 'packed';
        }
        if (updates.some(u => u.updateText.includes('shipped'))) {
            fulfillmentStep = 'shipped';
        }

        // 5. Combine all data into a single object for the view
        const escrowDetails = {
            id: dbData.id,
            productName: dbData.productName,
            totalAmount: dbData.totalAmount,
            buyerEmail: dbData.buyerEmail,
            artisanEmail: dbData.artisanEmail,
            courierName: dbData.courierName, // Include shipping info
            trackingNumber: dbData.trackingNumber, // Include shipping info
            currentState: escrowStateMap[Number(onChainData.state)],
            milestonesCompleted: Number(onChainData.currentMilestone),
        };

        // 6. Render the page, passing all necessary data
        res.render('escrow-status', {
            title: `Escrow #${escrowId}`,
            escrow: escrowDetails,
            updates: updates.reverse(), // Reverse the array for display (newest first)
            fulfillmentStep: fulfillmentStep, // Pass the current step to the view
            user: req.session.user,
            contractAddress: contractAddress,
            contractABI: contractABI,
            adminEmail: process.env.ADMIN_EMAIL
        });
    } catch (error) {
        console.error("Error fetching escrow details:", error);
        res.status(500).send("Failed to fetch escrow details.");
    }
};

// NEW: Function for the artisan to post an update
// In controllers/escrowController.js

// NEW function to handle the "packed" status update with proof
exports.confirmPacking = async (req, res) => {
    if (!req.session.user) { return res.redirect('/auth/login'); }
    try {
        const { escrowId } = req.params;
        const userEmail = req.session.user.email;

        // Security check: Make sure the user is the artisan for this escrow
        const [escrowRows] = await pool.execute('SELECT artisanEmail FROM escrows WHERE id = ?', [escrowId]);
        if (escrowRows.length === 0 || escrowRows[0].artisanEmail !== userEmail) {
            return res.status(403).send("You are not authorized to update this order.");
        }

        // Check if a file was uploaded
        if (!req.file) {
            req.flash('error_msg', 'Please upload a photo as proof.');
            return res.redirect(`/escrow/${escrowId}`);
        }

        // Create the update text and get the proof URL
        const updateText = "Order has been packed. A photo has been uploaded as proof.";
        const proofUrl = '/uploads/' + req.file.filename;

        // Save the update and the proof URL to the database
        await pool.execute(
            'INSERT INTO order_updates (escrowId, updateText, proofUrl) VALUES (?, ?, ?)',
            [escrowId, updateText, proofUrl]
        );

        req.flash('success_msg', 'Update posted successfully!');
        res.redirect(`/escrow/${escrowId}`);
    } catch (error) {
        console.error("Error confirming packing:", error);
        res.status(500).send("Failed to post update.");
    }
};

// NEW: Function to release a milestone
exports.releaseMilestone = async (req, res) => {
    if (!req.session.user || req.session.user.email !== process.env.ADMIN_EMAIL) {
        return res.status(403).send("You are not authorized to perform this action.");
    }
    try {
        const { escrowId } = req.params;
        console.log(`Admin is releasing milestone for escrow #${escrowId}...`);

        // Call the smart contract function using the backend's signer
        const tx = await kadamaiContract.releaseMilestonePayment(escrowId);
        const receipt = await tx.wait();
        console.log(`Transaction successful with hash: ${receipt.hash}`);

        // After success, query the contract again to get the new state
        const updatedOnChainData = await kadamaiContract.escrows(escrowId);
        const newStatus = escrowStateMap[Number(updatedOnChainData.state)];

        // Update our local database with the new status
        await pool.execute(
            'UPDATE escrows SET status = ? WHERE id = ?',
            [newStatus, escrowId]
        );

        console.log(`Escrow #${escrowId} status updated to: ${newStatus}`);
        res.redirect(`/escrow/${escrowId}`);

    } catch (error) {
        console.error("Error releasing milestone:", error);
        res.status(500).send("Failed to release milestone payment.");
    }
};


exports.markAsShipped = async (req, res) => {
    if (!req.session.user) { return res.redirect('/auth/login'); }
    try {
        const { escrowId } = req.params;
        const { courierName, trackingNumber } = req.body;
        const userEmail = req.session.user.email;

        // Security check: Make sure the user is the artisan for this escrow
        const [escrowRows] = await pool.execute('SELECT artisanEmail FROM escrows WHERE id = ?', [escrowId]);
        if (escrowRows.length === 0 || escrowRows[0].artisanEmail !== userEmail) {
            return res.status(403).send("You are not authorized to update this order.");
        }

        // 1. Update the escrows table with the new shipping info
        await pool.execute(
            'UPDATE escrows SET courierName = ?, trackingNumber = ? WHERE id = ?',
            [courierName, trackingNumber, escrowId]
        );

        // 2. Post a new update to the order history
        const updateText = `Order shipped via ${courierName}. Tracking Number: ${trackingNumber}`;
        await pool.execute(
            'INSERT INTO order_updates (escrowId, updateText) VALUES (?, ?)',
            [escrowId, updateText]
        );

        req.flash('success_msg', 'Shipping information saved!');
        res.redirect(`/escrow/${escrowId}`);
    } catch (error) {
        console.error("Error marking as shipped:", error);
        res.status(500).send("Failed to save shipping information.");
    }
};