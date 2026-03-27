'use strict';

const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const SALT_ROUNDS = 12; // bcrypt cost – good balance of security vs speed

/** Hash a password using bcrypt (async) */
async function hashPassword(plain) {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

/** Verify a plain password against a bcrypt hash (async) */
async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

/** Generate a cryptographically random hex token */
function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/** Generate a readable 6-digit numeric OTP */
function randomOTP() {
  const buf = crypto.randomBytes(3);
  const n   = ((buf[0] << 16) | (buf[1] << 8) | buf[2]) % 1000000;
  return String(n).padStart(6, '0');
}

/**
 * Generate a unique Lecturer ID from a pool of 999 billion.
 * Format: LEC-XXXXXXXXXX (10 chars from 32-char alphabet).
 * 32^10 = 1,099,511,627,776 > 999,000,000,000 ✓
 */
const UID_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateLecturerUID() {
  const bytes = crypto.randomBytes(10);
  let code = 'LEC-';
  for (const b of bytes) code += UID_ALPHA[b % 32];
  return code;
}

/** HMAC-SHA256 of a string – for fingerprint verification */
function hmac(data, secret) {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}

module.exports = {
  hashPassword, verifyPassword, randomToken, randomOTP,
  generateLecturerUID, hmac,
};
