'use strict';

require('dotenv').config();

const express     = require('express');
const cookieParser = require('cookie-parser');
const morgan      = require('morgan');
const path        = require('path');

const { initFirebase }   = require('./config/firebase');
const { applySecurity }  = require('./middleware/security');
const { apiLimiter }     = require('./middleware/rateLimit');
const { sanitizeBody }   = require('./middleware/validate');

// Route handlers
const authRoutes     = require('./routes/auth');
const adminRoutes    = require('./routes/admin');
const sessionRoutes  = require('./routes/sessions');
const taRoutes       = require('./routes/ta');

/* ─────────────────────────────────────────
   1. Init Firebase
───────────────────────────────────────── */
initFirebase();

/* ─────────────────────────────────────────
   2. Create Express app
───────────────────────────────────────── */
const app = express();

/* ─────────────────────────────────────────
   3. Trust proxy (for Railway / Render / etc.)
───────────────────────────────────────── */
app.set('trust proxy', 1);

/* ─────────────────────────────────────────
   4. Security headers, CORS, compression
───────────────────────────────────────── */
applySecurity(app);

/* ─────────────────────────────────────────
   5. Body parsers
───────────────────────────────────────── */
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: false, limit: '50kb' }));
app.use(cookieParser());

/* ─────────────────────────────────────────
   6. Request logging (skip in test)
───────────────────────────────────────── */
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

/* ─────────────────────────────────────────
   7. Global sanitise + rate limit
───────────────────────────────────────── */
app.use(sanitizeBody);
app.use('/api', apiLimiter);

/* ─────────────────────────────────────────
   8. API routes
───────────────────────────────────────── */
app.use('/api/auth',     authRoutes);
app.use('/api/admin',    adminRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/ta',       taRoutes);

/* ─────────────────────────────────────────
   9. Health check (for uptime monitors)
───────────────────────────────────────── */
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', ts: Date.now() });
});

/* ─────────────────────────────────────────
  10. 404 handler
───────────────────────────────────────── */
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Endpoint not found.' });
});

/* ─────────────────────────────────────────
  11. Global error handler
───────────────────────────────────────── */
app.use((err, _req, res, _next) => {
  if (err.message?.startsWith('CORS')) {
    return res.status(403).json({ success: false, error: 'CORS error.' });
  }
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, error: 'Internal server error.' });
});

/* ─────────────────────────────────────────
  12. Start
───────────────────────────────────────── */
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n🎓 UG QR Attendance API running on port ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   Allowed origin: ${process.env.ALLOWED_ORIGIN || '(any)'}\n`);
});

module.exports = app; // for testing
