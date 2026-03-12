/**
 * Auth Routes — Google OAuth2 flow
 * Uses token-in-URL pattern to handle cross-origin dev setup (3000 vs 3001).
 * Token is stored in localStorage on the frontend and sent as Authorization header.
 */
const express = require('express');
const { google } = require('googleapis');
const { createOAuth2Client, getAuthUrl, getOAuth2ClientWithTokens } = require('../utils/oauth');

// In-memory token store keyed by a random session ID
// In production, replace with Redis or a database
const tokenStore = new Map();

function generateId() {
  return require('crypto').randomBytes(32).toString('hex');
}

const router = express.Router();

// Initiate OAuth flow
router.get('/login', (req, res) => {
  const url = getAuthUrl();
  res.json({ authUrl: url });
});

// OAuth callback — exchange code for tokens, pass sessionId to frontend via URL
router.get('/callback', async (req, res) => {
  const { code, error } = req.query;
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

  if (error) {
    console.error('[Auth] OAuth error:', error);
    return res.redirect(`${frontendUrl}?auth_error=${encodeURIComponent(error)}`);
  }

  if (!code) {
    return res.redirect(`${frontendUrl}?auth_error=no_code`);
  }

  try {
    const oauth2Client = createOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Fetch user profile
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: userInfo } = await oauth2.userinfo.get();

    // Generate a session ID and store tokens server-side
    const sessionId = generateId();
    tokenStore.set(sessionId, {
      tokens,
      user: {
        id: userInfo.id,
        email: userInfo.email,
        name: userInfo.name,
        picture: userInfo.picture,
      },
      createdAt: Date.now(),
    });

    // Clean up sessions older than 24h
    const now = Date.now();
    for (const [key, val] of tokenStore.entries()) {
      if (now - val.createdAt > 24 * 60 * 60 * 1000) tokenStore.delete(key);
    }

    console.log(`[Auth] User authenticated: ${userInfo.email} — sessionId issued`);

    // Redirect to /callback on frontend — dedicated page handles the sid
    // Using /callback instead of / avoids any React Router or auth guard races
    res.redirect(`${frontendUrl}/callback?sid=${sessionId}`);
  } catch (err) {
    console.error('[Auth] Token exchange error:', err.message);
    res.redirect(`${frontendUrl}?auth_error=${encodeURIComponent('Token exchange failed: ' + err.message)}`);
  }
});

// Middleware to authenticate requests using x-session-id header
function requireAuth(req, res, next) {
  const sid = req.headers['x-session-id'];
  if (!sid) {
    return res.status(401).json({ error: 'Unauthorized', authRequired: true });
  }

  const session = tokenStore.get(sid);
  if (!session) {
    return res.status(401).json({ error: 'Session expired or invalid', authRequired: true });
  }

  // Attach to request
  req.sessionData = session;
  req.userTokens = session.tokens;

  // Build oauth2 client with stored tokens
  const oauth2Client = getOAuth2ClientWithTokens(session.tokens);
  oauth2Client.on('tokens', (newTokens) => {
    session.tokens = { ...session.tokens, ...newTokens };
    tokenStore.set(sid, session);
  });
  req.oauth2Client = oauth2Client;

  next();
}

// Get current user — frontend sends x-session-id header
router.get('/me', (req, res) => {
  const sid = req.headers['x-session-id'];
  if (!sid) return res.status(401).json({ authenticated: false });

  const session = tokenStore.get(sid);
  if (!session) return res.status(401).json({ authenticated: false });

  res.json({ authenticated: true, user: session.user });
});

// Logout
router.post('/logout', (req, res) => {
  const sid = req.headers['x-session-id'];
  if (sid) tokenStore.delete(sid);
  res.json({ message: 'Logged out successfully' });
});

// Debug: get access token (dev only)
router.get('/debug-token', (req, res) => {
  const sid = req.headers['x-session-id'];
  if (!sid) return res.json({ error: 'No x-session-id header sent' });
  const session = tokenStore.get(sid);
  if (!session) return res.json({ error: 'Session not found' });
  res.json({
    access_token: session.tokens.access_token,
    hint: 'node backend/debug_fields.js <ACCESS_TOKEN> <PROPERTY_ID>',
  });
});

module.exports = router;
module.exports.requireAuth = requireAuth;
