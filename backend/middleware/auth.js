'use strict';

const jwt      = require('jsonwebtoken');
const { getDB } = require('../config/firebase');

const SECRET   = () => process.env.JWT_SECRET;
const R_SECRET = () => process.env.JWT_REFRESH_SECRET;

/**
 * Sign a short-lived access token.
 * payload: { uid, role, email }
 */
function signAccess(payload) {
  return jwt.sign(payload, SECRET(), {
    expiresIn: process.env.JWT_EXPIRY || '8h',
    issuer:    'ug-qr-attendance',
    audience:  'ug-client',
  });
}

/** Sign a long-lived refresh token */
function signRefresh(payload) {
  return jwt.sign(payload, R_SECRET(), {
    expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d',
    issuer:    'ug-qr-attendance',
    audience:  'ug-refresh',
  });
}

/** Verify an access token. Throws on failure. */
function verifyAccess(token) {
  return jwt.verify(token, SECRET(), {
    issuer:   'ug-qr-attendance',
    audience: 'ug-client',
  });
}

/** Verify a refresh token. Throws on failure. */
function verifyRefresh(token) {
  return jwt.verify(token, R_SECRET(), {
    issuer:   'ug-qr-attendance',
    audience: 'ug-refresh',
  });
}

/**
 * Express middleware – require a valid JWT in the Authorization header.
 * Sets req.user = { uid, role, email }.
 */
async function requireAuth(req, res, next) {
  try {
    const header = req.headers['authorization'] || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'No token provided.' });
    }
    const token = header.slice(7);
    const decoded = verifyAccess(token);

    // Extra DB check: verify the user still exists and is not revoked
    const db = getDB();
    let snap;
    if (decoded.role === 'superAdmin') {
      snap = await db.ref('sa/id').once('value');
      if (!snap.val() || snap.val() !== decoded.uid) throw new Error('Revoked');
    } else if (decoded.role === 'coAdmin') {
      snap = await db.ref(`cas/${decoded.uid}/status`).once('value');
      if (snap.val() !== 'active') throw new Error('Revoked');
    } else if (decoded.role === 'lecturer') {
      snap = await db.ref(`lecs/${decoded.uid}/id`).once('value');
      if (!snap.val()) throw new Error('Revoked');
    } else if (decoded.role === 'ta') {
      snap = await db.ref(`tas/${decoded.uid}/status`).once('value');
      if (snap.val() !== 'active') throw new Error('Revoked');
    }

    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token.' });
  }
}

/** Role guard factory */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'Insufficient permissions.' });
    }
    next();
  };
}

/** Super-admin only */
const requireSuperAdmin = requireRole('superAdmin');

/** Super-admin OR co-admin */
const requireAdmin = requireRole('superAdmin', 'coAdmin');

/** Lecturer OR teaching assistant (TA) */
const requireLecOrTA = requireRole('lecturer', 'ta');

/** Any authenticated role */
const requireAny = requireRole('superAdmin', 'coAdmin', 'lecturer', 'ta');

module.exports = {
  signAccess, signRefresh, verifyAccess, verifyRefresh,
  requireAuth, requireRole, requireSuperAdmin, requireAdmin,
  requireLecOrTA, requireAny,
};
