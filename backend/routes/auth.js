'use strict';

const express = require('express');
const { body }  = require('express-validator');
const router    = express.Router();

const { getDB }                       = require('../config/firebase');
const { isLecturerEmail, isTAEmail }  = require('../config/constants');
const { hashPassword, verifyPassword, generateLecturerUID, randomToken } = require('../utils/crypto');
const { signAccess, signRefresh, verifyRefresh, requireAuth } = require('../middleware/auth');
const { checkValidation, sanitizeBody } = require('../middleware/validate');
const { authLimiter }                 = require('../middleware/rateLimit');

/* ─────────────────────────────────────────
   HELPER: check if super admin exists
───────────────────────────────────────── */
async function superAdminExists() {
  const db   = getDB();
  const snap = await db.ref('sa/email').once('value');
  return !!snap.val();
}

/* ─────────────────────────────────────────
   GET /auth/status
   Tells the frontend whether super admin exists.
   Public – no auth required.
───────────────────────────────────────── */
router.get('/status', async (_req, res) => {
  try {
    const exists = await superAdminExists();
    res.json({ success: true, superAdminExists: exists });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Server error.' });
  }
});

/* ─────────────────────────────────────────
   POST /auth/setup-super-admin
   One-time creation of the super admin.
   Blocked if super admin already exists.
───────────────────────────────────────── */
router.post('/setup-super-admin',
  authLimiter,
  sanitizeBody,
  [
    body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 100 }),
    body('email').trim().isEmail().withMessage('Valid email required.').normalizeEmail(),
    body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be 8–128 characters.'),
  ],
  checkValidation,
  async (req, res) => {
    try {
      if (await superAdminExists()) {
        return res.status(409).json({ success: false, error: 'Super admin already exists.' });
      }

      const { name, email, password } = req.body;
      const db   = getDB();
      const hash = await hashPassword(password);
      const uid  = randomToken(16);

      await db.ref('sa').set({
        id:        uid,
        name,
        email:     email.toLowerCase(),
        pwHash:    hash,
        createdAt: Date.now(),
      });

      const access  = signAccess ({ uid, role: 'superAdmin', email });
      const refresh = signRefresh({ uid, role: 'superAdmin', email });

      res.status(201).json({ success: true, access, refresh, user: { uid, name, email, role: 'superAdmin' } });
    } catch (err) {
      console.error('setup-super-admin:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

/* ─────────────────────────────────────────
   POST /auth/login
   Unified login: super admin, co-admin, lecturer, TA
───────────────────────────────────────── */
router.post('/login',
  authLimiter,
  sanitizeBody,
  [
    body('email').trim().isEmail().withMessage('Valid email required.').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  checkValidation,
  async (req, res) => {
    try {
      const { email, password } = req.body;
      const lEmail = email.toLowerCase();
      const db = getDB();

      // 1. Super admin?
      const saSnap = await db.ref('sa').once('value');
      const sa = saSnap.val();
      if (sa && sa.email === lEmail) {
        if (!(await verifyPassword(password, sa.pwHash))) {
          return res.status(401).json({ success: false, error: 'Invalid email or password.' });
        }
        const access  = signAccess ({ uid: sa.id, role: 'superAdmin', email: lEmail });
        const refresh = signRefresh({ uid: sa.id, role: 'superAdmin', email: lEmail });
        return res.json({ success: true, access, refresh, user: { uid: sa.id, name: sa.name, email: lEmail, role: 'superAdmin' } });
      }

      // 2. Co-admin?
      const caSnap = await db.ref('cas').orderByChild('email').equalTo(lEmail).once('value');
      const caMap  = caSnap.val();
      if (caMap) {
        const [uid, ca] = Object.entries(caMap)[0];
        if (ca.status !== 'active') return res.status(403).json({ success: false, error: ca.status === 'pending' ? 'Your application is pending approval.' : 'Your access has been revoked.' });
        if (!(await verifyPassword(password, ca.pwHash))) return res.status(401).json({ success: false, error: 'Invalid email or password.' });
        const access  = signAccess ({ uid, role: 'coAdmin', email: lEmail });
        const refresh = signRefresh({ uid, role: 'coAdmin', email: lEmail });
        return res.json({ success: true, access, refresh, user: { uid, name: ca.name, email: lEmail, role: 'coAdmin', department: ca.department } });
      }

      // 3. Lecturer?
      const lecSnap = await db.ref('lecs').orderByChild('email').equalTo(lEmail).once('value');
      const lecMap  = lecSnap.val();
      if (lecMap) {
        const [uid, lec] = Object.entries(lecMap)[0];
        if (!(await verifyPassword(password, lec.pwHash))) return res.status(401).json({ success: false, error: 'Invalid email or password.' });
        const access  = signAccess ({ uid, role: 'lecturer', email: lEmail });
        const refresh = signRefresh({ uid, role: 'lecturer', email: lEmail });
        return res.json({ success: true, access, refresh, user: { uid, name: lec.name, email: lEmail, role: 'lecturer', lecId: lec.lecId, department: lec.department } });
      }

      // 4. Teaching Assistant?
      const taSnap = await db.ref('tas').orderByChild('email').equalTo(lEmail).once('value');
      const taMap  = taSnap.val();
      if (taMap) {
        const [uid, ta] = Object.entries(taMap)[0];
        if (ta.status !== 'active') return res.status(403).json({ success: false, error: 'TA account not active.' });
        if (!(await verifyPassword(password, ta.pwHash))) return res.status(401).json({ success: false, error: 'Invalid email or password.' });
        const access  = signAccess ({ uid, role: 'ta', email: lEmail });
        const refresh = signRefresh({ uid, role: 'ta', email: lEmail });
        return res.json({ success: true, access, refresh, user: { uid, name: ta.name, email: lEmail, role: 'ta', linkedLecturers: ta.lecturers || [] } });
      }

      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    } catch (err) {
      console.error('login:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

/* ─────────────────────────────────────────
   POST /auth/refresh
   Issue a new access token using refresh token.
───────────────────────────────────────── */
router.post('/refresh',
  authLimiter,
  async (req, res) => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) return res.status(401).json({ success: false, error: 'Refresh token required.' });
      const decoded = verifyRefresh(refreshToken);
      const access  = signAccess({ uid: decoded.uid, role: decoded.role, email: decoded.email });
      res.json({ success: true, access });
    } catch {
      res.status(401).json({ success: false, error: 'Invalid refresh token.' });
    }
  }
);

/* ─────────────────────────────────────────
   POST /auth/register-lecturer
   Register with a unique ID issued by admin.
───────────────────────────────────────── */
router.post('/register-lecturer',
  authLimiter,
  sanitizeBody,
  [
    body('uniqueId').trim().notEmpty().withMessage('Unique ID is required.'),
    body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 120 }),
    body('email').trim().isEmail().withMessage('Valid email required.').normalizeEmail(),
    body('department').trim().notEmpty().withMessage('Department is required.'),
    body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be 8–128 characters.'),
  ],
  checkValidation,
  async (req, res) => {
    try {
      const { uniqueId, name, email, department, password } = req.body;
      const lEmail = email.toLowerCase();
      const db = getDB();

      // Validate UG email
      if (!isLecturerEmail(lEmail)) {
        return res.status(422).json({ success: false, error: 'Email must end with .ug.edu.gh' });
      }

      // Check email uniqueness
      const existsSnap = await db.ref('lecs').orderByChild('email').equalTo(lEmail).once('value');
      if (existsSnap.val()) return res.status(409).json({ success: false, error: 'An account with this email already exists.' });

      // Validate and claim unique ID
      const uidKey   = uniqueId.replace(/[^a-zA-Z0-9]/g, '_');
      const uidSnap  = await db.ref(`uids/${uidKey}`).once('value');
      const uidData  = uidSnap.val();
      if (!uidData || uidData.status !== 'available') {
        return res.status(409).json({ success: false, error: 'Invalid, already used, or revoked Unique ID.' });
      }

      const hash = await hashPassword(password);
      const uid  = randomToken(16);

      // Claim UID atomically
      await db.ref(`uids/${uidKey}`).update({ status: 'assigned', assignedTo: uid, assignedAt: Date.now() });

      // Save lecturer
      await db.ref(`lecs/${uid}`).set({
        id: uid, lecId: uniqueId, name, email: lEmail,
        department, pwHash: hash, createdAt: Date.now(),
      });

      const access  = signAccess ({ uid, role: 'lecturer', email: lEmail });
      const refresh = signRefresh({ uid, role: 'lecturer', email: lEmail });
      res.status(201).json({ success: true, access, refresh, user: { uid, name, email: lEmail, role: 'lecturer', lecId: uniqueId, department } });
    } catch (err) {
      console.error('register-lecturer:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

/* ─────────────────────────────────────────
   POST /auth/register-ta
   Teaching Assistant registers with invite code.
───────────────────────────────────────── */
router.post('/register-ta',
  authLimiter,
  sanitizeBody,
  [
    body('inviteCode').trim().notEmpty().withMessage('Invite code is required.'),
    body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 120 }),
    body('email').trim().isEmail().withMessage('Valid email required.').normalizeEmail(),
    body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be 8–128 characters.'),
  ],
  checkValidation,
  async (req, res) => {
    try {
      const { inviteCode, name, email, password } = req.body;
      const lEmail = email.toLowerCase();
      const db = getDB();

      // Validate TA email
      if (!isTAEmail(lEmail)) {
        return res.status(422).json({ success: false, error: 'Teaching assistant email must end with @st.ug.edu.gh' });
      }

      // Find invite
      const invSnap = await db.ref('taInvites').orderByChild('code').equalTo(inviteCode).once('value');
      const invMap  = invSnap.val();
      if (!invMap) return res.status(404).json({ success: false, error: 'Invalid invite code.' });

      const [invKey, inv] = Object.entries(invMap)[0];
      if (inv.usedAt) return res.status(409).json({ success: false, error: 'Invite code already used.' });
      if (inv.expiresAt < Date.now()) return res.status(410).json({ success: false, error: 'Invite code has expired.' });
      if (inv.toEmail.toLowerCase() !== lEmail) return res.status(403).json({ success: false, error: 'This code was issued for a different email address.' });

      // Check if TA already exists
      const taSnap = await db.ref('tas').orderByChild('email').equalTo(lEmail).once('value');
      let uid;
      const existingMap = taSnap.val();
      if (existingMap) {
        // TA already registered – add this lecturer to their list
        uid = Object.keys(existingMap)[0];
        const lecturers = existingMap[uid].lecturers || [];
        if (!lecturers.includes(inv.lecturerId)) {
          lecturers.push(inv.lecturerId);
          await db.ref(`tas/${uid}/lecturers`).set(lecturers);
        }
      } else {
        const hash = await hashPassword(password);
        uid = randomToken(16);
        await db.ref(`tas/${uid}`).set({
          id: uid, name, email: lEmail, pwHash: hash,
          lecturers: [inv.lecturerId], status: 'active', createdAt: Date.now(),
        });
      }

      // Mark invite used
      await db.ref(`taInvites/${invKey}`).update({ usedAt: Date.now(), taId: uid });

      const access  = signAccess ({ uid, role: 'ta', email: lEmail });
      const refresh = signRefresh({ uid, role: 'ta', email: lEmail });
      res.status(201).json({ success: true, access, refresh, user: { uid, name, email: lEmail, role: 'ta' } });
    } catch (err) {
      console.error('register-ta:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

/* ─────────────────────────────────────────
   POST /auth/co-admin-apply
   Public application for co-admin role.
───────────────────────────────────────── */
router.post('/co-admin-apply',
  authLimiter,
  sanitizeBody,
  [
    body('name').trim().notEmpty().withMessage('Name required.').isLength({ max: 120 }),
    body('email').trim().isEmail().withMessage('Valid email required.').normalizeEmail(),
    body('department').trim().notEmpty().withMessage('Department required.'),
    body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be 8–128 characters.'),
  ],
  checkValidation,
  async (req, res) => {
    try {
      const { name, email, department, password } = req.body;
      const lEmail = email.toLowerCase();
      const db = getDB();
      const hash = await hashPassword(password);
      const uid  = randomToken(16);
      await db.ref(`cas/${uid}`).set({
        id: uid, name, email: lEmail, department,
        pwHash: hash, status: 'pending', createdAt: Date.now(),
      });
      res.status(201).json({ success: true, message: 'Application submitted. Await super admin approval.' });
    } catch (err) {
      console.error('co-admin-apply:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

module.exports = router;
