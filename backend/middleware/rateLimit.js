'use strict';

const rateLimit = require('express-rate-limit');

const defaults = {
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, error: 'Too many requests — please try again later.' },
};

/** Strict limiter for auth endpoints */
const authLimiter = rateLimit({
  ...defaults,
  windowMs:  15 * 60 * 1000, // 15 min
  max:       10,
  message: { success: false, error: 'Too many auth attempts. Please wait 15 minutes.' },
});

/** Standard API limiter */
const apiLimiter = rateLimit({
  ...defaults,
  windowMs: 60 * 1000, // 1 min
  max:      60,
});

/** Very strict for sensitive actions (TA invite, password change) */
const strictLimiter = rateLimit({
  ...defaults,
  windowMs: 60 * 60 * 1000, // 1 hour
  max:      20,
});

/** Student check-in – allow bursts (many students at once) */
const checkinLimiter = rateLimit({
  ...defaults,
  windowMs: 60 * 1000,
  max:      200,
});

module.exports = { authLimiter, apiLimiter, strictLimiter, checkinLimiter };
