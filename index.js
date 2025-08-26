require('dotenv').config();

const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const session = require('express-session');
const flash = require('connect-flash');

// Import all route files
const indexRoutes = require('./routes/indexRoutes');
const authRoutes = require('./routes/authRoutes');
const artisanRoutes = require('./routes/artisanRoutes');
const buyerRoutes = require('./routes/buyerRoutes');
const productRoutes = require('./routes/productRoutes');
const escrowRoutes = require('./routes/escrowRoutes');
const marketplaceRoutes = require('./routes/marketplaceRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// --- MIDDLEWARE SETUP (Order is important) ---

// 1. View Engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 2. Body Parser
app.use(bodyParser.urlencoded({ extended: true }));

// 3. Static Files (CSS, Images)
app.use(express.static(path.join(__dirname, 'public')));

// 4. Express Session
app.use(session({
  secret: 'a-super-secret-key-for-kadamai',
  resave: false,
  saveUninitialized: true,
}));

// 5. Connect Flash
app.use(flash());

// 6. Global Variables Middleware (MUST be after session and flash)
app.use((req, res, next) => {
  res.locals.success_msg = req.flash('success_msg');
  res.locals.error_msg = req.flash('error_msg');
  res.locals.user = req.session.user || null;
  res.locals.adminEmail = process.env.ADMIN_EMAIL; // <-- ADD THIS LINE
  next();
});

// --- ROUTE HANDLERS (MUST be after all middleware) ---
app.use('/', indexRoutes);
app.use('/auth', authRoutes);
app.use('/artisan', artisanRoutes);
app.use('/buyer', buyerRoutes);
app.use('/product', productRoutes);
app.use('/escrow', escrowRoutes);
app.use('/marketplace', marketplaceRoutes);
app.use('/profile', require('./routes/profileRoutes'));
app.use('/admin', require('./routes/adminRoutes'));

// --- START SERVER ---
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});