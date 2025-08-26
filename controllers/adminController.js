const pool = require('../utils/db');

exports.getAdminDashboard = async (req, res) => {
    try {
        // Fetch all escrows that are not yet completed
        const [escrows] = await pool.execute(
            `SELECT e.*, p.name as productName 
             FROM escrows e JOIN products p ON e.productId = p.id 
             WHERE e.status != 'Completed' 
             ORDER BY e.createdAt DESC`
        );

        res.render('admin-dashboard', {
            title: 'Admin Dashboard',
            escrows: escrows,
            user: req.session.user
        });
    } catch (error) {
        console.error("Error fetching admin dashboard data:", error);
        res.status(500).send("Server error.");
    }
};