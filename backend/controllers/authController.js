const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { google } = require('googleapis');
const {
  createOAuth2Client,
  SCOPES,
  getOAuthConfigStatus,
  validateOAuthConfig
} = require('../config/googleAuth');
const { query } = require('../config/db');

const getOAuthStateCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 10 * 60 * 1000
});

/**
 * Initiate Google OAuth2 flow
 */
const initiateGoogleAuth = (req, res) => {
  try {
    validateOAuthConfig();

    const state = crypto.randomBytes(32).toString('hex');
    res.cookie('oauth_state', state, getOAuthStateCookieOptions());

    const oauth2Client = createOAuth2Client();
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'consent',
      include_granted_scopes: true,
      state
    });

    res.json({ authUrl });
  } catch (error) {
    console.error('OAuth configuration error:', {
      message: error.message,
      status: getOAuthConfigStatus()
    });
    res.status(error.statusCode || 500).json({
      error: 'OAuth is not configured on the backend. Check server logs for missing variables.'
    });
  }
};

/**
 * Issue JWT session
 */
const issueSession = (user) => jwt.sign(
  { userId: user.id, email: user.email },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

/**
 * Set session cookie
 */
const setSessionCookie = (res, token) => {
  res.cookie('authToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
};

/**
 * Handle Google OAuth2 callback
 */
const handleGoogleCallback = async (req, res) => {
  try {
    const { code, error, state } = req.query;
    const expectedState = req.cookies?.oauth_state;
    res.clearCookie('oauth_state', getOAuthStateCookieOptions());

    if (error) {
      return res.redirect(`${process.env.CLIENT_URL}/auth/callback?error=${encodeURIComponent(error)}`);
    }
    if (!state || !expectedState || state !== expectedState) {
      return res.redirect(`${process.env.CLIENT_URL}/auth/callback?error=${encodeURIComponent('Invalid OAuth state. Please try again.')}`);
    }
    if (!code) {
      return res.redirect(`${process.env.CLIENT_URL}/auth/callback?error=${encodeURIComponent('Authorization code missing')}`);
    }

    const oauth2Client = createOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data } = await oauth2.userinfo.get();

    if (!data.id || !data.email) {
      throw new Error('Google did not return a user profile');
    }

    const result = await query(`
      INSERT INTO users (google_id, email, name, picture, access_token, refresh_token)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (google_id) DO UPDATE SET
        email = EXCLUDED.email,
        name = EXCLUDED.name,
        picture = EXCLUDED.picture,
        access_token = EXCLUDED.access_token,
        refresh_token = COALESCE(EXCLUDED.refresh_token, users.refresh_token),
        updated_at = NOW()
      RETURNING *
    `, [data.id, data.email, data.name || null, data.picture || null, tokens.access_token || null, tokens.refresh_token || null]);

    const user = result.rows[0];
    const token = issueSession(user);
    setSessionCookie(res, token);

    res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${encodeURIComponent(token)}&success=true`);
  } catch (callbackError) {
    console.error('OAuth callback error:', callbackError);
    res.redirect(`${process.env.CLIENT_URL}/auth/callback?error=${encodeURIComponent('Authentication failed')}`);
  }
};

/**
 * Verify JWT token
 */
const verifyToken = async (req, res) => {
  try {
    const bearerToken = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
    const token = req.body?.token || req.query?.token || bearerToken || req.cookies?.authToken;

    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const result = await query(
      'SELECT id, google_id, email, name, picture FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    res.json({
      uid: user.id,
      id: user.id,
      name: user.name,
      email: user.email,
      picture: user.picture
    });
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};

/**
 * Get current user info
 */
const getMe = async (req, res) => {
  const user = req.user;
  res.json({
    uid: user.id,
    id: user.id,
    name: user.name,
    email: user.email,
    picture: user.picture
  });
};

/**
 * Logout user
 */
const logout = (req, res) => {
  res.clearCookie('authToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
  });
  res.json({ success: true });
};

module.exports = { initiateGoogleAuth, handleGoogleCallback, verifyToken, getMe, logout };