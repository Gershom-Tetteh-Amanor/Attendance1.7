'use strict';

const express = require('express');
const router  = express.Router();
const { body } = require('express-validator');

const { getDB }                 = require('../config/firebase');
const { requireAuth, requireSuperAdmin, requireAdmin } = require('../middleware/auth');
const { checkValidation, sanitizeBody } = require('../middleware/validate');
const { apiLimiter, strictLimiter }     = require('../middleware/rateLimit');
const { generateLecturerUID }           = require('../utils/crypto');

// All routes require JWT
router.use(requireAuth);

/* ── GET /admin/stats ── */
router.get('/stats', requireAdmin, apiLimiter, async (req, res) => {
  try {
    const db = getDB();
    const [lecs, sess, cas, uids] = await Promise.all([
      db.ref('lecs').once('value'),
      db.ref('sessions').once('value'),
      db.ref('cas').once('value'),
      db.ref('uids').once('value'),
    ]);
    const uidsVal = uids.val() || {};
    res.json({
      success: true,
      stats: {
        lecturers:  Object.keys(lecs.val()  || {}).length,
        sessions:   Object.keys(sess.val()  || {}).length,
        coAdmins:   Object.values(cas.val() || {}).filter(c=>c.status==='active').length,
        pendingCAs: Object.values(cas.val() || {}).filter(c=>c.status==='pending').length,
        uidIssued:  Object.keys(uidsVal).length,
        uidAvail:   Object.values(uidsVal).filter(u=>u.status==='available').length,
      },
    });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── GET /admin/uids ── Super admin + co-admin */
router.get('/uids', requireAdmin, apiLimiter, async (req, res) => {
  try {
    const db   = getDB();
    const snap = await db.ref('uids').once('value');
    const data = Object.entries(snap.val() || {}).map(([, v]) => v);
    res.json({ success: true, uids: data });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── POST /admin/uids/generate ── */
router.post('/uids/generate',
  requireAdmin, strictLimiter, sanitizeBody,
  [ body('intendedFor').optional().trim().isLength({ max: 120 }), body('department').optional().trim() ],
  checkValidation,
  async (req, res) => {
    try {
      const db  = getDB();
      const all = await db.ref('uids').once('value');
      const existing = new Set(Object.values(all.val() || {}).map(u => u.id));
      let uid; let tries = 0;
      do { uid = generateLecturerUID(); tries++; } while (existing.has(uid) && tries < 50);
      const key   = uid.replace(/[^a-zA-Z0-9]/g, '_');
      const entry = {
        id: uid, status: 'available',
        intendedFor: req.body.intendedFor || '(unspecified)',
        department:  req.body.department  || '',
        createdBy:   req.user.uid,
        createdAt:   Date.now(),
      };
      await db.ref(`uids/${key}`).set(entry);
      res.status(201).json({ success: true, uid: entry });
    } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
  }
);

/* ── DELETE /admin/uids/:id ── Revoke a UID */
router.delete('/uids/:id', requireAdmin, strictLimiter, async (req, res) => {
  try {
    const db  = getDB();
    const key = req.params.id.replace(/[^a-zA-Z0-9]/g, '_');
    await db.ref(`uids/${key}`).update({ status: 'revoked' });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── GET /admin/lecturers ── */
router.get('/lecturers', requireAdmin, apiLimiter, async (req, res) => {
  try {
    const db   = getDB();
    const snap = await db.ref('lecs').once('value');
    const lecs = Object.values(snap.val() || {}).map(l => ({ ...l, pwHash: undefined }));
    res.json({ success: true, lecturers: lecs });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── DELETE /admin/lecturers/:uid ── Super admin only */
router.delete('/lecturers/:uid', requireSuperAdmin, strictLimiter, async (req, res) => {
  try {
    const db  = getDB();
    const uid = req.params.uid;
    const lecSnap = await db.ref(`lecs/${uid}`).once('value');
    const lec = lecSnap.val();
    if (!lec) return res.status(404).json({ success: false, error: 'Lecturer not found.' });
    // Free up the UID
    const key = lec.lecId.replace(/[^a-zA-Z0-9]/g, '_');
    await db.ref(`uids/${key}`).update({ status: 'available', assignedTo: null, assignedAt: null });
    await db.ref(`lecs/${uid}`).remove();
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── GET /admin/sessions ── All sessions (super admin) */
router.get('/sessions', requireSuperAdmin, apiLimiter, async (req, res) => {
  try {
    const db   = getDB();
    const snap = await db.ref('sessions').once('value');
    const sessions = Object.values(snap.val() || {}).sort((a,b) => b.createdAt - a.createdAt);
    res.json({ success: true, sessions });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── GET /admin/backups ── Full backup data (super admin) */
router.get('/backups', requireSuperAdmin, apiLimiter, async (req, res) => {
  try {
    const db   = getDB();
    const snap = await db.ref('backup').once('value');
    res.json({ success: true, backups: snap.val() || {} });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── GET /admin/coadmins ── List all co-admins (super admin) */
router.get('/coadmins', requireSuperAdmin, apiLimiter, async (req, res) => {
  try {
    const db   = getDB();
    const snap = await db.ref('cas').once('value');
    const cas  = Object.entries(snap.val() || {}).map(([uid, c]) => ({ ...c, uid, pwHash: undefined }));
    res.json({ success: true, coAdmins: cas });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── POST /admin/coadmins/:uid/approve ── */
router.post('/coadmins/:uid/approve', requireSuperAdmin, strictLimiter, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`cas/${req.params.uid}`).update({ status: 'active', approvedAt: Date.now() });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── POST /admin/coadmins/:uid/reject ── */
router.post('/coadmins/:uid/reject', requireSuperAdmin, strictLimiter, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`cas/${req.params.uid}`).remove();
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── DELETE /admin/coadmins/:uid ── Revoke or delete */
router.delete('/coadmins/:uid', requireSuperAdmin, strictLimiter, async (req, res) => {
  try {
    const db = getDB();
    if (req.query.mode === 'revoke') {
      await db.ref(`cas/${req.params.uid}`).update({ status: 'revoked' });
    } else {
      await db.ref(`cas/${req.params.uid}`).remove();
    }
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

module.exports = router;
