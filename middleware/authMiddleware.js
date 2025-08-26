exports.isAdmin = (req, res, next) => {
    // Check if user is logged in and their email matches the admin email
    if (req.session.user && req.session.user.email === process.env.ADMIN_EMAIL) {
        return next(); // User is an admin, proceed to the next function
    }
    // If not an admin, redirect them
    req.flash('error_msg', 'You are not authorized to view this page.');
    res.redirect('/');
};