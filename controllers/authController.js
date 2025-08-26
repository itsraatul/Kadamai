const pool = require('../utils/db');
const bcrypt = require('bcrypt');
const saltRounds = 10;

exports.getLoginPage = (req, res) => {
    res.render('login', { title: 'Login' });
};

exports.getRegisterPage = (req, res) => {
    res.render('register', { title: 'Register' });
};

exports.register = async (req, res) => {
    try {
        // FIXED: Added walletAddress to the list of variables from the form
        const { email, role, password, walletAddress } = req.body;

        // Check if essential fields are present
        if (!email || !password || !role) {
            req.flash('error_msg', 'Please fill in all required fields.');
            return res.redirect('/auth/register');
        }

        const hashedPassword = await bcrypt.hash(password, saltRounds);

        const [result] = await pool.execute(
            'INSERT INTO users (email, password, role, walletAddress) VALUES (?, ?, ?, ?)',
            [email, hashedPassword, role, walletAddress || null]
        );

        req.session.user = {
            id: result.insertId,
            email: email,
            role: role
        };
        
        req.flash('success_msg', 'You are now registered and can log in!');
        res.redirect('/auth/login');

    } catch (error) {
        console.error("Registration error:", error);
        // Check for duplicate email error
        if (error.code === 'ER_DUP_ENTRY') {
            req.flash('error_msg', 'That email is already registered.');
        } else {
            req.flash('error_msg', 'Something went wrong. Please try again.');
        }
        res.redirect('/auth/register');
    }
};


exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // 1. Find the user by email in the database
        const [users] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
        
        // 2. If no user is found, show an error
        if (users.length === 0) {
            req.flash('error_msg', 'No user found with that email.');
            return res.redirect('/auth/login');
        }
        
        const user = users[0];

        // 3. Compare the submitted password with the stored hash to create isMatch
        const isMatch = await bcrypt.compare(password, user.password);

        // 4. If passwords don't match, show an error
        if (!isMatch) {
            req.flash('error_msg', 'Password incorrect.');
            return res.redirect('/auth/login');
        }

        // 5. If successful, create a session for the user
        req.session.user = {
            id: user.id,
            email: user.email,
            role: user.role
        };
        
        req.flash('success_msg', 'You are now logged in.');
        
        // 6. Redirect to the appropriate dashboard
        if (user.role === 'artisan') {
            res.redirect('/artisan/dashboard');
        } else {
            res.redirect('/buyer/dashboard');
        }
        
    } catch (error) {
        console.error("Login error:", error);
        req.flash('error_msg', 'An error occurred. Please try again.');
        res.redirect('/auth/login');
    }
};

exports.logout = (req, res) => {
    // 1. Set the flash message while the session still exists.
    req.flash('success_msg', 'You have been logged out.');

    // 2. Then, destroy the session.
    req.session.destroy(err => {
        if (err) {
            console.error("Error destroying session:", err);
            return res.redirect('/');
        }
        // 3. Clear the cookie and redirect.
        res.clearCookie('connect.sid');
        res.redirect('/auth/login');
    });
};