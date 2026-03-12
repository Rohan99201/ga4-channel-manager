/**
 * Google OAuth2 Client — singleton factory
 */
const { google } = require('googleapis');

const SCOPES = [
  'https://www.googleapis.com/auth/analytics.edit',
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
];

function createOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getAuthUrl() {
  const oauth2Client = createOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent', // Force to always get refresh_token
  });
}

function getOAuth2ClientWithTokens(tokens) {
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials(tokens);

  // Auto-refresh handler
  oauth2Client.on('tokens', (newTokens) => {
    if (newTokens.refresh_token) {
      console.log('[OAuth] Received new refresh_token');
    }
  });

  return oauth2Client;
}

module.exports = { createOAuth2Client, getAuthUrl, getOAuth2ClientWithTokens, SCOPES };
