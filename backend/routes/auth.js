const express = require('express');
const authenticateUser = require('../middleware/auth');
const {
  initiateGoogleAuth,
  handleGoogleCallback,
  verifyToken,
  getMe,
  logout
} = require('../controllers/authController');

const router = express.Router();

/**
 * GET /api/auth/google
 * Initiate Google OAuth flow
 */
router.get('/google', initiateGoogleAuth);

/**
 * GET /api/auth/google/callback
 * Handle Google OAuth callback
 */
router.get('/google/callback', handleGoogleCallback);

/**
 * POST /api/auth/verify
 * Verify JWT and return user data
 */
router.post('/verify', verifyToken);

/**
 * GET /api/auth/verify
 * Get current user data
 */
router.get('/verify', authenticateUser, getMe);

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get('/me', authenticateUser, getMe);

/**
 * POST /api/auth/logout
 * Logout user by clearing tokens
 */
router.post('/logout', logout);

/**
 * GET /api/auth/google/status
 * Check if user has connected Google account
 */
router.get('/google/status', authenticateUser, (req, res) => {
  res.json({
    connected: Boolean(req.user.access_token || req.user.refresh_token),
    hasTokens: Boolean(req.user.access_token)
  });
});

module.exports = router;