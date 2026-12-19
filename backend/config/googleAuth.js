const { google } = require('googleapis');

const getOAuthConfigStatus = () => ({
  hasClientId: Boolean(process.env.GOOGLE_CLIENT_ID),
  hasClientSecret: Boolean(process.env.GOOGLE_CLIENT_SECRET),
  hasRedirectUri: Boolean(process.env.GOOGLE_REDIRECT_URI)
});

const validateOAuthConfig = () => {
  const status = getOAuthConfigStatus();
  const missing = [];

  if (!status.hasClientId) missing.push('GOOGLE_CLIENT_ID');
  if (!status.hasClientSecret) missing.push('GOOGLE_CLIENT_SECRET');
  if (!status.hasRedirectUri) missing.push('GOOGLE_REDIRECT_URI');

  if (missing.length) {
    const error = new Error(`Missing Google OAuth config: ${missing.join(', ')}`);
    error.statusCode = 500;
    throw error;
  }
};

const createOAuth2Client = () => new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

const oauth2Client = createOAuth2Client();

const SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/drive.file'
];

module.exports = {
  oauth2Client,
  createOAuth2Client,
  SCOPES,
  getOAuthConfigStatus,
  validateOAuthConfig
};