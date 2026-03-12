/**
 * GA4 Channel Group Manager — Backend Server
 * Production-grade Express.js with Google OAuth2 + Analytics Admin API
 */

require('dotenv').config();

// ─── Startup validation — fail fast if required env vars are missing ─────────
const REQUIRED_ENV = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI', 'SESSION_SECRET'];
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.error('\n❌ Missing required environment variables:', missing.join(', '));
  console.error('   Copy backend/.env.example to backend/.env and fill in the values.\n');
  process.exit(1);
}

const express = require('express');
const cors = require('cors');
const session = require('express-session');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const accountsRoutes = require('./routes/accounts');
const channelGroupsRoutes = require('./routes/channelGroups');
const suggestionsRoutes = require('./routes/suggestions');

const app = express();
const PORT = process.env.PORT || 3001;

// Trust Render/Vercel reverse proxy — required for req.ip, secure cookies, rate limiting
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// ─── Security Middleware ────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // Relaxed for API server
}));

const ALLOWED_ORIGINS = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:3001',
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-session-id'],
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// ─── Core Middleware ────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ─── Session ────────────────────────────────────────────────────────────────
app.use(session({
  secret: process.env.SESSION_SECRET || 'fallback-dev-secret-change-in-prod',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
  },
}));

// ─── Routes ─────────────────────────────────────────────────────────────────
app.use('/auth', authRoutes);
app.use('/api/accounts', accountsRoutes);
app.use('/api/channel-groups', channelGroupsRoutes);
app.use('/api/suggestions', suggestionsRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// ─── Debug routes (development only) ────────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  // GET /debug-token → send x-session-id header to get your access token
  app.get('/debug-token', (req, res) => {
    const sid = req.headers['x-session-id'];
    res.json({ message: 'Use GET /auth/debug-token with x-session-id header', sid_received: !!sid });
  });

  // GET /debug-probe/:propertyId — send x-session-id header
  app.get('/debug-probe/:propertyId', async (req, res) => {
    const sid = req.headers['x-session-id'];
    if (!sid) {
      return res.status(401).json({ error: 'Send x-session-id header (get it from localStorage in your browser console: localStorage.getItem("ga4_sid"))' });
    }

    // Get token from auth module's tokenStore
    const authModule = require('./routes/auth');
    // tokenStore is module-scoped in auth.js, access via debug endpoint
    return res.json({ hint: 'Use GET /auth/debug-token with x-session-id header to get access token, then run: node backend/debug_fields.js <TOKEN> <PROPERTY_ID>' });
  });
}

// ─── Global Error Handler ───────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Error]', err.stack);
  const status = err.status || err.code || 500;
  res.status(typeof status === 'number' ? status : 500).json({
    error: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
});

// ─── 404 Handler ────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

app.listen(PORT, () => {
  console.log(`\n🚀 GA4 Channel Manager API running on http://localhost:${PORT}`);
  console.log(`📋 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔑 OAuth Callback: ${process.env.GOOGLE_REDIRECT_URI}\n`);
});

module.exports = app;
