// server.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env.firebase') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/auth');
const uploadRoutes = require('./routes/upload');
const formRoutes = require('./routes/forms');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// ===========================
// Middleware
// ===========================
const normalizeOrigin = (url) => url.trim().replace(/\/+$/, '');

const allowedOrigins = new Set(
  [
    ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : []),
    ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',') : []),
    'https://google-form-question-uploader-front.vercel.app',
    'http://localhost:5173',
  ]
    .map(normalizeOrigin)
    .filter(Boolean)
);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (health checks, curl, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.has(normalizeOrigin(origin))) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(helmet());
app.use(cors(corsOptions));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===========================
// API ROUTES
// ===========================
app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);     // ✔ FIXED — this route now exists
app.use('/api/forms', formRoutes);
app.use('/api/auth', authRoutes);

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
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
