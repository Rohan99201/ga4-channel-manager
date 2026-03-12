/**
 * Auth middleware — re-exports requireAuth from routes/auth.js
 * which uses the in-memory token store keyed by x-session-id header.
 */
const { requireAuth } = require('../routes/auth');
module.exports = { requireAuth };
