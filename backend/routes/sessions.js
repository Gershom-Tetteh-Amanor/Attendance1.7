'use strict';

const express = require('express');
const router  = express.Router();
const { body, param } = require('express-validator');

const { getDB }                   = require('../config/firebase');
const { requireAuth, requireLecOrTA } = require('../middleware/auth');
const { checkValidation, sanitizeBody } = require('../middleware/validate');
const { apiLimiter, checkinLimiter }    = require('../middleware/rateLimit');
const { randomToken }             = require('../utils/crypto');

router.use(requireAuth);

/* ── POST /sessions/start ── Lecturer or TA starts a session */
router.post('/start',
  requireLecOrTA, apiLimiter, sanitizeBody,
  [
    body('courseCode').trim().notEmpty().withMessage('Course code required.').toUpperCase(),
    body('courseName').trim().notEmpty().withMessage('Course name required.'),
    body('durationMins').isInt({ min: 5, max: 180 }).withMessage('Duration must be 5–180 min.'),
    body('lat').optional().isFloat(),
    body('lng').optional().isFloat(),
    body('radius').optional().isInt({ min: 20, max: 1000 }),
    body('locEnabled').optional().isBoolean(),
  ],
  checkValidation,
  async (req, res) => {
    try {
      const db = getDB();
      const { courseCode, courseName, durationMins, lat, lng, radius, locEnabled } = req.body;
      const { uid, role } = req.user;

      // Determine the owning lecturer
      let lecUid, lecName, lecId, department;
      if (role === 'lecturer') {
        const snap = await db.ref(`lecs/${uid}`).once('value');
        const lec  = snap.val();
        if (!lec) return res.status(404).json({ success: false, error: 'Lecturer not found.' });
        lecUid = uid; lecName = lec.name; lecId = lec.lecId; department = lec.department;
      } else {
        // TA – get first linked lecturer for this context
        const snap = await db.ref(`tas/${uid}`).once('value');
        const ta   = snap.val();
        if (!ta || !ta.lecturers?.length) return res.status(403).json({ success: false, error: 'No lecturer linked to this TA.' });
        lecUid = req.body.lecturerUid || ta.lecturers[0];
        const lecSnap = await db.ref(`lecs/${lecUid}`).once('value');
        const lec = lecSnap.val();
        lecName = lec.name; lecId = lec.lecId; department = lec.department;
      }

      // Block if another session with same course code is active for this lecturer
      const activeSnap = await db.ref('sessions')
        .orderByChild('lecFbId').equalTo(lecUid).once('value');
      const activeSessions = activeSnap.val() || {};
      const conflict = Object.values(activeSessions).find(
        s => s.courseCode === courseCode && s.active
      );
      if (conflict) {
        return res.status(409).json({
          success: false,
          error: `A session for ${courseCode} is already active. End it first.`,
        });
      }

      const token      = randomToken(20);
      const sessionId  = token.slice(0, 12);
      const expiresAt  = Date.now() + durationMins * 60 * 1000;

      const session = {
        id: sessionId, token,
        courseCode, courseName,
        lecturer:    lecName,
        lecId,
        lecFbId:     lecUid,
        startedBy:   uid,
        startedByRole: role,
        department,
        date:        new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }),
        expiresAt,
        durationMins,
        lat:         lat || null,
        lng:         lng || null,
        radius:      radius || null,
        locEnabled:  !!locEnabled,
        active:      true,
        createdAt:   Date.now(),
      };

      await db.ref(`sessions/${sessionId}`).set(session);
      res.status(201).json({ success: true, session });
    } catch (err) {
      console.error('session/start:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

/* ── POST /sessions/:id/end ── End session and back up */
router.post('/:id/end', requireLecOrTA, apiLimiter,
  async (req, res) => {
    try {
      const db  = getDB();
      const sid = req.params.id;
      const snap = await db.ref(`sessions/${sid}`).once('value');
      if (!snap.val()) return res.status(404).json({ success: false, error: 'Session not found.' });
      const session = snap.val();
      if (!session.active) return res.status(409).json({ success: false, error: 'Session already ended.' });

      // Auth: must be the lecturer or a TA linked to that lecturer
      const { uid, role } = req.user;
      const allowed = role === 'lecturer'
        ? session.lecFbId === uid
        : (await db.ref(`tas/${uid}/lecturers`).once('value')).val()?.includes(session.lecFbId);
      if (!allowed) return res.status(403).json({ success: false, error: 'Not your session.' });

      const records = (await db.ref(`sessions/${sid}/records`).once('value')).val() || {};
      const blocked = (await db.ref(`sessions/${sid}/blocked`).once('value')).val() || {};

      await db.ref(`sessions/${sid}`).update({ active: false, endedAt: Date.now() });
      // Admin backup – preserved even if lecturer deletes their copy
      await db.ref(`backup/${session.lecId}/${sid}`).set({
        session: { ...session, active: false, endedAt: Date.now() },
        records,
        blocked,
        savedAt: new Date().toISOString(),
      });

      res.json({ success: true });
    } catch (err) {
      console.error('session/end:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

/* ── GET /sessions/my ── Sessions for current lecturer/TA */
router.get('/my', requireLecOrTA, apiLimiter, async (req, res) => {
  try {
    const db = getDB();
    const { uid, role } = req.user;
    let lecUid = uid;
    if (role === 'ta') {
      const snap = await db.ref(`tas/${uid}/lecturers`).once('value');
      const linked = snap.val() || [];
      lecUid = req.query.lecturerUid || linked[0];
    }
    if (!lecUid) return res.json({ success: true, sessions: [] });
    const snap = await db.ref('sessions').orderByChild('lecFbId').equalTo(lecUid).once('value');
    const sessions = Object.values(snap.val() || {}).sort((a,b) => b.createdAt - a.createdAt);
    res.json({ success: true, sessions });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── POST /sessions/:id/checkin ── Student check-in */
router.post('/:id/checkin',
  checkinLimiter, sanitizeBody,
  [
    body('name').trim().notEmpty().withMessage('Name required.').isLength({ max: 120 }),
    body('studentId').trim().notEmpty().withMessage('Student ID required.').isLength({ max: 60 }),
    body('fingerprint').trim().notEmpty().withMessage('Fingerprint required.'),
    body('lat').optional().isFloat(),
    body('lng').optional().isFloat(),
  ],
  checkValidation,
  async (req, res) => {
    try {
      const db  = getDB();
      const sid = req.params.id;
      const { name, studentId, fingerprint, lat, lng } = req.body;

      const snap = await db.ref(`sessions/${sid}`).once('value');
      const sess = snap.val();
      if (!sess) return res.status(404).json({ success: false, error: 'Session not found.' });
      if (!sess.active) return res.status(410).json({ success: false, error: 'This session has ended.' });
      if (Date.now() > sess.expiresAt) return res.status(410).json({ success: false, error: 'Session has expired.' });

      const normSid = studentId.toUpperCase().trim();
      const fpKey   = fingerprint.replace(/[^a-zA-Z0-9]/g, '_');

      // Block duplicate device
      const devSnap = await db.ref(`sessions/${sid}/devs/${fpKey}`).once('value');
      if (devSnap.exists()) {
        const recsSnap = await db.ref(`sessions/${sid}/records`).once('value');
        const who = Object.values(recsSnap.val() || {}).find(r => r.fingerprint === fingerprint);
        await db.ref(`sessions/${sid}/blocked`).push({ name, studentId, reason: `Device already used by ${who?.name || 'another student'}`, time: new Date().toLocaleTimeString() });
        return res.status(409).json({ success: false, error: `This device already checked in${who ? ' as ' + who.name : ''}. One device per session.` });
      }

      // Block duplicate student ID
      const sidKey  = Buffer.from(normSid).toString('base64').replace(/[^a-zA-Z0-9]/g,'_');
      const sidSnap = await db.ref(`sessions/${sid}/sids/${sidKey}`).once('value');
      if (sidSnap.exists()) {
        const recsSnap = await db.ref(`sessions/${sid}/records`).once('value');
        const who = Object.values(recsSnap.val() || {}).find(r => r.studentId.toUpperCase() === normSid);
        await db.ref(`sessions/${sid}/blocked`).push({ name, studentId, reason: `Student ID already used by ${who?.name || 'another'}`, time: new Date().toLocaleTimeString() });
        return res.status(409).json({ success: false, error: `Student ID already registered${who ? ' by ' + who.name : ''}.` });
      }

      // Location check
      let locNote = '';
      if (sess.locEnabled && sess.lat != null) {
        if (!lat || !lng) {
          await db.ref(`sessions/${sid}/blocked`).push({ name, studentId, reason: 'Location not provided', time: new Date().toLocaleTimeString() });
          return res.status(422).json({ success: false, error: 'Location required for this session.' });
        }
        const R   = 6371000;
        const dL  = (lng - sess.lng) * Math.PI / 180;
        const dLt = (lat - sess.lat) * Math.PI / 180;
        const a   = Math.sin(dLt/2)**2 + Math.cos(sess.lat*Math.PI/180)*Math.cos(lat*Math.PI/180)*Math.sin(dL/2)**2;
        const dist = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
        if (dist > sess.radius) {
          await db.ref(`sessions/${sid}/blocked`).push({ name, studentId, reason: `Too far: ${dist}m (limit ${sess.radius}m)`, time: new Date().toLocaleTimeString() });
          return res.status(403).json({ success: false, error: `You are ${dist}m away. Must be within ${sess.radius}m.` });
        }
        locNote = `${dist}m from classroom`;
      }

      const now = new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'});

      // Write check-in
      await Promise.all([
        db.ref(`sessions/${sid}/devs/${fpKey}`).set(true),
        db.ref(`sessions/${sid}/sids/${sidKey}`).set(normSid),
        db.ref(`sessions/${sid}/records`).push({
          name, studentId, fingerprint,
          locNote, time: now, checkedAt: Date.now(),
        }),
      ]);

      res.json({ success: true, message: 'Attendance recorded successfully.' });
    } catch (err) {
      console.error('checkin:', err);
      res.status(500).json({ success: false, error: 'Server error.' });
    }
  }
);

/* ── DELETE /sessions/:id ── Soft delete (lecturer's view) */
router.delete('/:id', requireLecOrTA, apiLimiter, async (req, res) => {
  try {
    const db = getDB();
    await db.ref(`sessions/${req.params.id}`).update({ deletedByLec: true });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

module.exports = router;
