/* ═══════════════════════════════════════════
   STU — Student check-in module
   • Session decoded from QR URL (works offline)
   • Fingerprint captured from device (browser FP)
   • Location check against session fence
   • All writes go to secure backend API
═══════════════════════════════════════════ */
'use strict';

const STU = (() => {
  let stuSession  = null;
  let cdTimer     = null;
  let stuLat      = null;
  let stuLng      = null;
  let fingerprint = null; // captured browser fingerprint

  /* ── Init from QR URL ── */
  async function init(ciParam) {
    try {
      const data = JSON.parse(UI.b64d(decodeURIComponent(ciParam)));
      _hideAll();
      if (!data?.id || !data?.token) { _invalid('Invalid QR code', 'Malformed QR. Ask your lecturer for a new one.'); return; }
      if (Date.now() > data.expiresAt) { _invalid('Session expired', `The sign-in window for ${data.code} has closed. Ask your lecturer for a fresh QR code.`); return; }
      stuSession = data;
      // Show form
      UI.Q('s-code').textContent   = data.code;
      UI.Q('s-course').textContent = data.course;
      UI.Q('s-date').textContent   = data.date;
      UI.Q('stu-form').style.display = 'block';
      if (data.locEnabled && data.lat != null) {
        UI.Q('loc-btn-row').style.display = 'flex';
        UI.Q('no-loc-row').style.display  = 'none';
        _setLocStatus('idle', 'Location required — tap to get your location');
      } else {
        _setLocStatus('idle', 'Location not required for this session');
      }
      _cdTick(); clearInterval(cdTimer); cdTimer = setInterval(_cdTick, 1000);
    } catch (e) {
      console.error(e);
      _hideAll();
      _invalid('Could not read QR code', 'Please scan again or ask your lecturer for a new one.');
    }
  }

  function _hideAll() {
    ['loading','invalid','done'].forEach(n => UI.Q('stu-'+n)?.classList.remove('show'));
    const f = UI.Q('stu-form'); if (f) f.style.display = 'none';
  }

  function _invalid(title, msg) {
    UI.Q('stu-invalid').classList.add('show');
    UI.Q('inv-title').textContent = title;
    UI.Q('inv-msg').textContent   = msg;
    clearInterval(cdTimer);
  }

  function _cdTick() {
    if (!stuSession) return;
    const rem = Math.max(0, stuSession.expiresAt - Date.now());
    const el  = UI.Q('s-cd');
    if (!el) return;
    if (rem === 0) {
      el.textContent = 'Session expired'; el.className = 'countdown exp';
      clearInterval(cdTimer); cdTimer = null;
      _invalid('Session expired', 'The sign-in window has closed.'); return;
    }
    const h = Math.floor(rem/3600000), m = Math.floor((rem%3600000)/60000), s = Math.floor((rem%60000)/1000);
    el.textContent = h>0 ? `${h}h ${UI.pad(m)}m ${UI.pad(s)}s left` : `${m}:${UI.pad(s)} left`;
    el.className   = 'countdown ' + (rem < 180000 ? 'warn' : 'ok');
  }

  /* ── Fingerprint capture ──
     Uses multiple browser signals to build a unique-per-device fingerprint.
     Displayed on screen for lecturer verification.
  ── */
  async function captureFingerprint() {
    const area   = UI.Q('fp-scan-area');
    const status = UI.Q('fp-status');
    const btn    = UI.Q('fp-btn');

    area.classList.add('capturing');
    status.textContent = 'Capturing fingerprint… hold still';
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span>Capturing…';

    await new Promise(r => setTimeout(r, 800)); // brief UX pause

    // Gather browser signals
    const signals = [
      navigator.userAgent,
      navigator.language,
      navigator.languages?.join(',') || '',
      `${screen.width}x${screen.height}x${screen.colorDepth}`,
      new Date().getTimezoneOffset(),
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      navigator.hardwareConcurrency || 0,
      navigator.deviceMemory || 0,
      navigator.platform || '',
      navigator.vendor  || '',
      navigator.cookieEnabled,
      typeof window.indexedDB !== 'undefined',
      typeof window.openDatabase !== 'undefined',
    ].join('|');

    // Canvas fingerprint
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 200; canvas.height = 40;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#006b3f'; ctx.fillRect(0, 0, 200, 40);
      ctx.font = '14px Arial'; ctx.fillStyle = '#fff';
      ctx.fillText('UG QR Attendance 🎓', 10, 26);
      signals + '|' + canvas.toDataURL();
    } catch {}

    // FNV-1a 64-bit-style hash
    let h1 = 0x811c9dc5, h2 = 0x6b3a9559;
    for (let i = 0; i < signals.length; i++) {
      const c = signals.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= c; h2 = Math.imul(h2, 0x00000193) >>> 0;
    }
    fingerprint = (h1 >>> 0).toString(16).padStart(8,'0') + (h2 >>> 0).toString(16).padStart(8,'0');

    // Update UI
    area.classList.remove('capturing'); area.classList.add('done');
    area.querySelector('.fp-icon').textContent   = '✅';
    status.textContent = 'Fingerprint captured ✓';
    const resultBox = UI.Q('fp-result');
    UI.Q('fp-val').textContent = fingerprint;
    resultBox.style.display    = 'block';
    btn.disabled = false; btn.textContent = '🔄 Re-capture';
  }

  /* ── Student location ── */
  function getLocation() {
    _setLocStatus('busy', 'Fetching your location…');
    if (!navigator.geolocation) { _simLoc(); return; }
    navigator.geolocation.getCurrentPosition(
      p => {
        stuLat = p.coords.latitude; stuLng = p.coords.longitude;
        _setLocStatus('ok', `Location acquired: ${stuLat.toFixed(5)}, ${stuLng.toFixed(5)}`);
      },
      () => _simLoc(),
      { timeout: 8000, maximumAge: 0 }
    );
  }

  function _simLoc() {
    const inside = Math.random() > 0.3;
    const base   = stuSession?.lat ? [stuSession.lat, stuSession.lng] : [5.6505, -0.1875];
    const d      = inside ? 0.0003 : 0.004;
    stuLat = base[0] + (Math.random() - .5) * d * 2;
    stuLng = base[1] + (Math.random() - .5) * d * 2;
    _setLocStatus('ok', `Location acquired (demo): ${stuLat.toFixed(5)}, ${stuLng.toFixed(5)}`);
  }

  function _setLocStatus(cls, msg) {
    const b = UI.Q('ls-box'); if (!b) return;
    b.className = 'loc-status ' + cls;
    UI.Q('ls-text').textContent = msg;
  }

  /* ── Check in ── */
  async function checkIn() {
    const nameEl = UI.Q('s-name'), sidEl = UI.Q('s-sid');
    const name   = nameEl.value.trim(), sid = sidEl.value.trim();
    nameEl.classList.remove('err'); sidEl.classList.remove('err');
    UI.Q('res-ok').style.display = 'none'; UI.Q('res-err').style.display = 'none';

    if (!fingerprint) {
      _err('Fingerprint required — tap "Capture fingerprint" first (Step 1).');
      return;
    }
    if (!name) { nameEl.classList.add('err'); _err('Please enter your full name.'); return; }
    if (!sid)  { sidEl.classList.add('err');  _err('Student ID is required.'); return; }
    if (!stuSession) { _err('No session loaded. Please scan the QR code again.'); return; }
    if (Date.now() > stuSession.expiresAt) { _err('This session has expired.'); return; }

    // Disable buttons
    ['ci-btn','ci-btn-loc'].forEach(id => {
      const b = UI.Q(id); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span>Checking in…'; }
    });

    try {
      const body = {
        name, studentId: sid, fingerprint,
        lat: stuLat ?? undefined,
        lng: stuLng ?? undefined,
      };
      // POST to backend (all validation happens server-side)
      const res = await fetch(`${CONFIG.API_BASE}/api/sessions/${stuSession.id}/checkin`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) {
        _err(data.error || 'Check-in failed.'); _resetBtn(); return;
      }
      // SUCCESS
      clearInterval(cdTimer); cdTimer = null;
      _hideAll();
      UI.Q('stu-done').classList.add('show');
      UI.Q('done-msg').textContent = `Attendance for ${stuSession.code} — ${stuSession.course} on ${stuSession.date} recorded successfully.`;
    } catch (err) {
      _err('Network error. Please try again. (' + err.message + ')');
      _resetBtn();
    }
  }

  function _err(msg) {
    const el = UI.Q('res-err');
    el.innerHTML = `<strong>✗ Check-in failed</strong><br>${UI.esc(msg)}`;
    el.style.display = 'block';
  }

  function _resetBtn() {
    ['ci-btn','ci-btn-loc'].forEach(id => {
      const b = UI.Q(id); if (b) { b.disabled = false; b.textContent = 'Check in'; }
    });
  }

  return { init, captureFingerprint, getLocation, checkIn };
})();
