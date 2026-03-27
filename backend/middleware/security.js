'use strict';

const helmet      = require('helmet');
const cors        = require('cors');
const compression = require('compression');

/**
 * Apply all security HTTP headers and CORS policy.
 * Call app.use(applySecurity(app)) once at startup.
 */
function applySecurity(app) {
  // Compression
  app.use(compression());

  // Security headers via Helmet
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc:     ["'self'"],
        scriptSrc:      ["'self'"],
        styleSrc:       ["'self'", "'unsafe-inline'"],
        imgSrc:         ["'self'", 'data:', 'https:'],
        connectSrc:     ["'self'"],
        frameSrc:       ["'none'"],
        objectSrc:      ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false, // may break Firebase SDK in browser
  }));

  // Remove X-Powered-By
  app.disable('x-powered-by');

  // CORS – only allow the configured frontend origin
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);

  app.use(cors({
    origin: (origin, cb) => {
      // Allow no-origin (Postman / server-to-server) only in dev
      if (!origin && process.env.NODE_ENV !== 'production') return cb(null, true);
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`CORS: origin '${origin}' not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }));

  // Prevent open redirect
  app.use((req, res, next) => {
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });
}

module.exports = { applySecurity };
