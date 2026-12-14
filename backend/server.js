// server.js
const loadEnv = require('./config/loadEnv');
loadEnv();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { getOAuthConfigStatus } = require('./config/googleAuth');
const { pingDatabase, getDbConfigStatus } = require('./config/db');

const authRoutes = require('./routes/auth');
const uploadRoutes = require('./routes/upload');
const formRoutes = require('./routes/forms');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// ===========================
// Middleware
// ===========================
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(morgan('dev'));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===========================
// API ROUTES
// ===========================
app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);     // ✔ FIXED — this route now exists
app.use('/api/forms', formRoutes);

// ===========================
// Health Check
// ===========================
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    timestamp: new Date().toISOString() 
  });
});

// ===========================
// Global Error Handler
// ===========================
app.use(errorHandler);

// ===========================
// Start Server
// ===========================
// Vercel imports the Express app as a serverless function. Start a listener
// only when this file is launched directly for local development.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);

    const oauthStatus = getOAuthConfigStatus();
    console.log('[Startup] OAuth config status:', oauthStatus);

    const dbStatus = getDbConfigStatus();
    console.log('[Startup] DB config status:', dbStatus);

    pingDatabase()
      .then((result) => {
        console.log('[Startup] DB connection status: connected', result);
      })
      .catch((error) => {
        console.error('[Startup] DB connection status: failed', error.message);
      });
  });
}

module.exports = app;
