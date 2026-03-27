'use strict';

const express = require('express');
const router  = express.Router();
const { body } = require('express-validator');

const { getDB }            = require('../config/firebase');
const { isTAEmail }        = require('../config/constants');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkValidation, sanitizeBody } = require('../middleware/validate');
const { strictLimiter }    = require('../middleware/rateLimit');
const { randomToken }      = require('../utils/crypto');
const { sendTAInvite }     = require('../utils/email');

router.use(requireAuth);

/* ── POST /ta/invite ── Lecturer sends a TA invite */
router.post('/invite',
  requireRole('lecturer'), strictLimiter, sanitizeBody,
  [ body('taEmail').trim().isEmail().normalizeEmail().withMessage('Valid email required.') ],
  checkValidation,
  async (req, res) => {
    try {
      const { taEmail } = req.body;
      const lEmail = taEmail.toLowerCase();
      const db = getDB();

      if (!isTAEmail(lEmail)) {
        return res.status(422).json({ success: false, error: 'Teaching assistant email must end with @st.ug.edu.gh' });
      }

      // Get lecturer details
      const lecSnap = await db.ref(`lecs/${req.user.uid}`).once('value');
      const lec     = lecSnap.val();
      if (!lec) return res.status(404).json({ success: false, error: 'Lecturer not found.' });

      // Check if TA already linked
      const taSnap = await db.ref('tas').orderByChild('email').equalTo(lEmail).once('value');
      const taMap  = taSnap.val();
      if (taMap) {
        const [taUid, ta] = Object.entries(taMap)[0];
        if (ta.lecturers?.includes(req.user.uid)) {
          return res.status(409).json({ success: false, error: 'This TA is already linked to your account.' });
        }
        // Link existing TA
        const lecturers = [...(ta.lecturers || []), req.user.uid];
        await db.ref(`tas/${taUid}/lecturers`).set(lecturers);
        return res.json({ success: true, message: 'TA linked to your dashboard.' });
      }

      // Generate invite code
      const code      = randomToken(3).toUpperCase(); // 6-char hex code
      const inviteKey = randomToken(16);
      const signupUrl = `${process.env.FRONTEND_URL}/index.html#ta-signup`;

      await db.ref(`taInvites/${inviteKey}`).set({
        code,
        toEmail:    lEmail,
        lecturerId: req.user.uid,
        createdAt:  Date.now(),
        expiresAt:  Date.now() + 48 * 60 * 60 * 1000, // 48 hours
        usedAt:     null,
      });

      await sendTAInvite({ toEmail: lEmail, lecName: lec.name, code, signupUrl });

      res.status(201).json({ success: true, message: `Invite sent to ${lEmail}.` });
    } catch (err) {
      console.error('ta/invite:', err);
      res.status(500).json({ success: false, error: 'Failed to send invite. Check SMTP settings.' });
    }
  }
);

/* ── GET /ta/mine ── Get TAs linked to current lecturer */
router.get('/mine', requireRole('lecturer'), async (req, res) => {
  try {
    const db   = getDB();
    const snap = await db.ref('tas').orderByChild('lecturers').once('value');
    const all  = Object.entries(snap.val() || {})
      .filter(([, ta]) => ta.lecturers?.includes(req.user.uid))
      .map(([uid, ta]) => ({ uid, name: ta.name, email: ta.email, status: ta.status }));
    res.json({ success: true, tas: all });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

/* ── DELETE /ta/:taUid ── Remove a TA from lecturer's dashboard */
router.delete('/:taUid', requireRole('lecturer'), strictLimiter, async (req, res) => {
  try {
    const db    = getDB();
    const { taUid } = req.params;
    const snap  = await db.ref(`tas/${taUid}/lecturers`).once('value');
    const lecs  = (snap.val() || []).filter(id => id !== req.user.uid);
    await db.ref(`tas/${taUid}/lecturers`).set(lecs);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, error: 'Server error.' }); }
});

module.exports = router;
