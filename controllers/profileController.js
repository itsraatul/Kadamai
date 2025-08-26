const pool = require('../utils/db');

// Show the user's profile page
exports.getProfilePage = async (req, res) => {
    if (!req.session.user) {
        return res.redirect('/auth/login');
    }
    try {
        const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
        if (rows.length === 0) {
            return res.redirect('/auth/login'); // Should not happen if session is valid
        }
        res.render('profile', {
            title: 'My Profile',
            user: req.session.user,
            profileData: rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Error fetching profile data.");
    }
};

// Handle the profile update form submission
exports.updateProfile = async (req, res) => {
    if (!req.session.user) {
        return res.redirect('/auth/login');
    }
    try {
        const { walletAddress } = req.body;
        await pool.execute(
            'UPDATE users SET walletAddress = ? WHERE id = ?',
            [walletAddress, req.session.user.id]
        );
        res.redirect('/profile');
    } catch (error) {
        console.error(error);
        res.status(500).send("Error updating profile.");
    }
};