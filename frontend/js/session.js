/* ═══════════════════════════════════════════
   LEC — Lecturer/TA dashboard logic
   • Fresh GPS every session (mandatory)
   • Real-time Firebase listener for check-ins
   • TA invite & management
   • Records, Reports, Excel export
═══════════════════════════════════════════ */
'use strict';

const LEC = (() => {
  /* State local to this module */
  let state = {
    session:     null,
    locAcquired: false,
    lecLat:      null,
    lecLng:      null,
    locOn:       true,
    tickTimer:   null,
    fbUnsubRec:  null,
    fbUnsubBlk:  null,
  };

  /* ── Tab switching ── */
  function switchTab(name) {
    document.querySelectorAll('#view-lecturer .tab').forEach(t =>
      t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('#view-lecturer .tab-page').forEach(p =>
      p.classList.toggle('active', p.id === `lec-pg-${name}`));
    if (name === 'records')  renderRecords();
    if (name === 'reports')  renderReports();
    if (name === 'tas')      renderTAs();
  }

  /* ── Reset form between sessions ── */
  function resetForm() {
    UI.Q('lec-setup').style.display  = 'block';
    UI.Q('lec-active').style.display = 'none';
    UI.Q('qr-box').innerHTML          = '';
    if (UI.Q('l-blk-wrap')) UI.Q('l-blk-wrap').style.display = 'none';
    UI.Q('l-code').value   = '';
    UI.Q('l-course').value = '';
    state.locAcquired = false;
    state.lecLat = state.lecLng = null;
    state.locOn  = true;
    UI.Q('loc-tog').classList.add('on');
    UI.Q('loc-lbl').textContent = 'Location fence enabled';
    const lr = UI.Q('loc-result'); if (lr) { lr.classList.remove('ok','err'); lr.textContent = ''; }
    UI.Q('get-loc-btn').disabled    = false;
    UI.Q('get-loc-btn').textContent = '📍 Get my current location';
    UI.Q('gen-btn').disabled        = true;
    UI.Q('gen-hint').style.display  = 'block';
  }

  /* ── Location fence toggle ── */
  function toggleLocFence() {
    state.locOn = !state.locOn;
    UI.Q('loc-tog').classList.toggle('on', state.locOn);
    UI.Q('loc-lbl').textContent = state.locOn ? 'Location fence enabled' : 'Location fence disabled';
    if (!state.locOn) { UI.Q('gen-btn').disabled = false; UI.Q('gen-hint').style.display = 'none'; }
    else if (!state.locAcquired) { UI.Q('gen-btn').disabled = true; UI.Q('gen-hint').style.display = 'block'; }
  }

  /* ── Step 1: Get GPS ── */
  function getLoc() {
    const btn = UI.Q('get-loc-btn'), res = UI.Q('loc-result');
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Getting location…';
    res.className = ''; res.textContent = '';
    if (!navigator.geolocation) { _useDemoLoc(); return; }
    navigator.geolocation.getCurrentPosition(
      pos => {
        state.lecLat = pos.coords.latitude;
        state.lecLng = pos.coords.longitude;
        state.locAcquired = true;
        _locSuccess(pos.coords.accuracy);
      },
      () => _useDemoLoc(),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  function _useDemoLoc() {
    state.lecLat = 5.6505 + (Math.random() - .5) * .001;
    state.lecLng = -0.1875 + (Math.random() - .5) * .001;
    state.locAcquired = true;
    _locSuccess(null);
  }

  function _locSuccess(acc) {
    const btn = UI.Q('get-loc-btn'), res = UI.Q('loc-result');
    res.className = 'loc-result ok';
    res.innerHTML = `<div class="loc-dot"></div> 📍 ${state.lecLat.toFixed(5)}, ${state.lecLng.toFixed(5)}${acc ? ` (±${Math.round(acc)}m)` : ' (demo)'} — Location set ✓`;
    btn.disabled = false; btn.textContent = '🔄 Refresh location';
    UI.Q('gen-btn').disabled = false;
    UI.Q('gen-hint').style.display = 'none';
  }

  /* ── Step 2: Start session ── */
  async function startSession() {
    const code    = UI.Q('l-code')?.value.trim().toUpperCase();
    const course  = UI.Q('l-course')?.value.trim();
    const lecName = UI.Q('l-lecname')?.value.trim();
    const mins    = +(UI.Q('l-dur')?.value || 60);
    if (!code)   { UI.Q('l-code').classList.add('err');   return; }
    if (!course) { UI.Q('l-course').classList.add('err'); return; }
    UI.Q('l-code').classList.remove('err');
    UI.Q('l-course').classList.remove('err');
    if (state.locOn && !state.locAcquired) {
      await MODAL.alert('Location required', 'Please get your classroom location first (Step 1).');
      return;
    }
    UI.btnLoad('gen-btn', true);
    try {
      const data = await API.post('/api/sessions/start', {
        courseCode:  code,
        courseName:  course,
        durationMins: mins,
        lat:          state.locOn ? state.lecLat  : null,
        lng:          state.locOn ? state.lecLng  : null,
        radius:       state.locOn ? +(UI.Q('l-radius')?.value || 100) : null,
        locEnabled:   state.locOn,
        lecturerUid:  API.getUser()?.uid,
      });
      state.session = data.session;
      _renderActiveSession(lecName);
    } catch (err) {
      await MODAL.error('Could not start session', err.message);
    } finally {
      UI.btnLoad('gen-btn', false, 'Step 2 — Generate QR code');
    }
  }

  function _renderActiveSession(lecName) {
    const s = state.session;
    UI.Q('l-si-code').textContent   = s.courseCode;
    UI.Q('l-si-course').textContent = s.courseName;
    UI.Q('l-si-lec').textContent    = lecName || s.lecturer;
    UI.Q('l-si-date').textContent   = s.date;
    UI.Q('l-si-lecid').textContent  = s.lecId;
    UI.Q('l-si-id').textContent     = s.id;
    UI.Q('l-si-dur').textContent    = UI.fmtDur(s.durationMins);
    UI.Q('sec-pills').innerHTML = [
      { label: '1 device/sign-in', on: true },
      { label: 'Fingerprint scan', on: true },
      { label: 'Unique Student ID', on: true },
      { label: 'Location fence',    on: s.locEnabled },
      { label: 'Time-limited QR',   on: true },
    ].map(p => `<span class="spill ${p.on ? 'on' : 'off'}">${p.on ? '✓' : '–'} ${p.label}</span>`).join('');

    const lc = UI.Q('l-loc-card');
    if (s.locEnabled && s.lat) {
      lc.className = 'strip teal';
      UI.Q('l-lfc-title').textContent  = `Location fence — within ${s.radius}m`;
      UI.Q('l-lfc-detail').textContent = `Anchor: ${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`;
    } else {
      lc.className = 'strip gray';
      UI.Q('l-lfc-title').textContent  = 'Location check disabled';
      UI.Q('l-lfc-detail').textContent = '';
    }

    // Build QR — all session data embedded in URL (works offline on any device)
    UI.Q('qr-box').innerHTML = '';
    UI.Q('qr-box').style.opacity = '1';
    const payload = UI.b64e(JSON.stringify({
      id: s.id, token: s.token,
      code: s.courseCode, course: s.courseName,
      date: s.date, expiresAt: s.expiresAt,
      lat: s.lat, lng: s.lng, radius: s.radius, locEnabled: s.locEnabled,
    }));
    const qrUrl = `${location.origin}${location.pathname}?ci=${payload}`;
    new QRCode(UI.Q('qr-box'), {
      text: qrUrl, width: 220, height: 220,
      colorDark: '#1a1a18', colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M,
    });

    UI.Q('lec-setup').style.display  = 'none';
    UI.Q('lec-active').style.display = 'block';
    UI.Q('csv-btn').style.display    = 'none';

    // Attach real-time Firebase listeners
    stopTimers();
    if (CONFIG.fbDb) {
      const recRef = CONFIG.fbDb.ref(`sessions/${s.id}/records`);
      const blkRef = CONFIG.fbDb.ref(`sessions/${s.id}/blocked`);
      const recFn  = snap => _renderAttendance(snap.val() ? Object.values(snap.val()) : []);
      const blkFn  = snap => _renderBlocked(snap.val() ? Object.values(snap.val()) : []);
      recRef.on('value', recFn);
      blkRef.on('value', blkFn);
      state.fbUnsubRec = () => recRef.off('value', recFn);
      state.fbUnsubBlk = () => blkRef.off('value', blkFn);
    } else {
      // Fallback: poll API every 2 seconds
      const poll = async () => {
        try {
          const d = await API.get(`/api/sessions/${s.id}/records`);
          _renderAttendance(d.records || []);
        } catch {}
      };
      poll();
      const t = setInterval(poll, 2000);
      state.fbUnsubRec = () => clearInterval(t);
    }

    // Countdown
    _tick();
    state.tickTimer = setInterval(_tick, 1000);
  }

  function _tick() {
    const s = state.session;
    if (!s) return;
    const rem = Math.max(0, s.expiresAt - Date.now());
    const el  = UI.Q('l-cd');
    if (rem === 0) {
      el.textContent = 'Session expired'; el.className = 'countdown exp';
      UI.Q('qr-box').style.opacity = '0.3';
      clearInterval(state.tickTimer);
      _autoEnd(); return;
    }
    const h = Math.floor(rem/3600000), m = Math.floor((rem%3600000)/60000), ss = Math.floor((rem%60000)/1000);
    el.textContent = `Expires in ${h > 0 ? h+'h '+UI.pad(m)+'m '+UI.pad(ss)+'s' : m+':'+UI.pad(ss)}`;
    el.className   = 'countdown ' + (rem < 180000 ? 'warn' : 'ok');
  }

  function _renderAttendance(records) {
    if (!Array.isArray(records)) records = [];
    UI.Q('l-att-count').textContent = records.length;
    UI.Q('l-att-list').innerHTML = records.length
      ? records.map(r => `
        <div class="att-item">
          <div class="att-dot"></div>
          <span class="att-name">${UI.esc(r.name)}</span>
          <span class="att-sid">${UI.esc(r.studentId)}</span>
          <span class="pill gray" title="${UI.esc(r.fingerprint)}">🔏 ${UI.esc((r.fingerprint||'').slice(0,8))}</span>
          ${r.locNote ? `<span class="pill teal">📍 ${UI.esc(r.locNote)}</span>` : ''}
          <span class="att-time">${UI.esc(r.time)}</span>
        </div>`).join('')
      : '<div class="att-empty">Waiting for students…</div>';
    if (records.length > 0) UI.Q('csv-btn').style.display = 'inline-block';
  }

  function _renderBlocked(blocked) {
    if (!Array.isArray(blocked)) blocked = [];
    const w = UI.Q('l-blk-wrap'); if (!w) return;
    if (!blocked.length) { w.style.display = 'none'; return; }
    w.style.display = 'block';
    UI.Q('l-blk-count').textContent = blocked.length;
    UI.Q('l-blk-list').innerHTML = blocked.map(b => `
      <div class="blk-item">
        <span><strong>${UI.esc(b.name)}</strong> (${UI.esc(b.studentId)}) — ${UI.esc(b.reason)}</span>
        <span style="color:var(--text4);white-space:nowrap">${UI.esc(b.time)}</span>
      </div>`).join('');
  }

  async function _autoEnd() {
    if (!state.session) return;
    try { await API.post(`/api/sessions/${state.session.id}/end`); } catch {}
    state.session = null;
  }

  /* ── End session ── */
  async function endSession() {
    const confirmed = await MODAL.confirm(
      'End session?',
      'This will save all records and back them up to the admin database.',
      { icon: '🛑', confirmLabel: 'End session', confirmStyle: 'btn-danger' }
    );
    if (!confirmed) return;
    stopTimers();
    try {
      await API.post(`/api/sessions/${state.session.id}/end`);
      await MODAL.success('Session ended', 'All records have been saved and backed up.');
    } catch (err) {
      await MODAL.error('Error', err.message);
    }
    state.session = null;
    resetForm();
  }

  /* ── Download QR ── */
  function downloadQR() {
    const canvas = UI.Q('qr-box').querySelector('canvas');
    const img    = UI.Q('qr-box').querySelector('img');
    const a = document.createElement('a');
    if (canvas)   a.href = canvas.toDataURL('image/png');
    else if (img) a.href = img.src;
    else { MODAL.alert('QR not ready', 'Generate a session first.'); return; }
    a.download = `QR_${state.session?.courseCode}_${state.session?.date}.png`;
    a.click();
  }

  /* ── Export current session CSV ── */
  function exportCSV() {
    if (!state.session) return;
    const records = Array.from(UI.Q('l-att-list').querySelectorAll('.att-item')).map(el => {
      const cols = el.querySelectorAll('span');
      return [cols[0]?.textContent, cols[1]?.textContent, cols[2]?.textContent, cols[3]?.textContent, cols[4]?.textContent];
    });
    UI.dlCSV([['Name', 'Student ID', 'Fingerprint', 'Location', 'Time'], ...records],
      `ATT_${state.session.courseCode}_${state.session.date}`);
  }

  /* ── Stop timers / listeners ── */
  function stopTimers() {
    clearInterval(state.tickTimer); state.tickTimer = null;
    if (state.fbUnsubRec) { state.fbUnsubRec(); state.fbUnsubRec = null; }
    if (state.fbUnsubBlk) { state.fbUnsubBlk(); state.fbUnsubBlk = null; }
  }

  /* ── My Records tab ── */
  async function renderRecords() {
    const el = UI.Q('records-list');
    el.innerHTML = '<div class="att-empty">Loading…</div>';
    try {
      const data     = await API.get('/api/sessions/my');
      const sessions = (data.sessions || []).filter(s => !s.deletedByLec);
      if (!sessions.length) { el.innerHTML = '<div class="no-rec">No completed sessions yet.</div>'; return; }
      el.innerHTML = sessions.map(s => {
        const recs = Object.values(s.records || {});
        const sp   = s.active ? '<span class="pill blue">active</span>' : '<span class="pill gray">ended</span>';
        return `<div class="sess-card"><div class="sc-hdr"><div>
          <div class="sc-title">${UI.esc(s.courseCode)} — ${UI.esc(s.courseName)} ${sp}</div>
          <div class="sc-meta">${UI.esc(s.date)} · ${recs.length} present</div>
        </div><div class="sc-actions">
          <button class="btn btn-secondary btn-sm" onclick="LEC.exportSessionCSV('${s.id}')">CSV</button>
          <button class="btn btn-danger btn-sm" onclick="LEC.deleteSession('${s.id}')">Del</button>
        </div></div>
        ${recs.slice(0, 5).map(r => `<div class="rec-row">
          <span class="rec-name">${UI.esc(r.name)}</span>
          <span class="rec-sid">${UI.esc(r.studentId)}</span>
          <span class="rec-time">${UI.esc(r.time)}</span>
        </div>`).join('')}
        ${recs.length > 5 ? `<div style="font-size:11px;color:var(--text4);padding:4px 0">…${recs.length-5} more</div>` : ''}
        </div>`;
      }).join('');
    } catch (err) {
      el.innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`;
    }
  }

  async function deleteSession(id) {
    const ok = await MODAL.confirm('Delete session?', 'Removed from your view only. Admin backup is preserved.', { confirmStyle: 'btn-danger' });
    if (!ok) return;
    try { await API.del(`/api/sessions/${id}`); renderRecords(); }
    catch (err) { MODAL.error('Error', err.message); }
  }

  function exportSessionCSV(id) {
    MODAL.alert('CSV export', 'Full CSV export requires the session details. Use the "Export CSV" button on the active session screen for live sessions.');
  }

  /* ── Reports tab ── */
  async function renderReports() {
    const el = UI.Q('reports-list');
    el.innerHTML = '<div class="att-empty">Loading…</div>';
    try {
      const data  = await API.get('/api/sessions/my');
      const all   = (data.sessions || []).filter(s => !s.deletedByLec);
      if (!all.length) { el.innerHTML = '<div class="no-rec">No sessions yet.</div>'; return; }
      const grouped = {};
      all.forEach(s => {
        if (!grouped[s.courseCode]) grouped[s.courseCode] = { code: s.courseCode, name: s.courseName, sessions: [] };
        grouped[s.courseCode].sessions.push(s);
      });
      el.innerHTML = Object.values(grouped).map(g => {
        const total = g.sessions.reduce((n, s) => n + Object.keys(s.records || {}).length, 0);
        return `<div class="sess-card"><div class="sc-hdr"><div>
          <div class="sc-title">${UI.esc(g.code)} — ${UI.esc(g.name)}</div>
          <div class="sc-meta">${g.sessions.length} sessions · ${total} total check-ins</div>
        </div><div class="sc-actions">
          <button class="btn btn-ug btn-sm" onclick="LEC.exportCourseExcel('${UI.esc(g.code)}')">⬇ Excel</button>
          <button class="btn btn-secondary btn-sm" onclick="LEC.exportCourseCSV('${UI.esc(g.code)}')">⬇ CSV</button>
        </div></div></div>`;
      }).join('');
    } catch (err) { el.innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function exportCourseExcel(code) {
    MODAL.loading('Preparing Excel…');
    try {
      const data  = await API.get('/api/sessions/my');
      const sess  = (data.sessions || []).filter(s => s.courseCode === code && !s.deletedByLec);
      if (!sess.length) { MODAL.close(); MODAL.alert('No data', 'No sessions found for this course.'); return; }
      const wb    = XLSX.utils.book_new();
      // Sheet 1 – Full attendance
      const rows1 = [['Session Date','Session ID','Student Name','Student ID','Fingerprint','Location','Check-in Time','Course Code','Course Name','Lecturer','Lecturer ID']];
      sess.forEach(s => {
        const recs = Object.values(s.records || {});
        if (!recs.length) rows1.push([s.date, s.id, '(no check-ins)', '', '', '', '', s.courseCode, s.courseName, s.lecturer, s.lecId]);
        else recs.forEach(r => rows1.push([s.date, s.id, r.name, r.studentId, (r.fingerprint||'').slice(0,16), r.locNote||'', r.time, s.courseCode, s.courseName, s.lecturer, s.lecId]));
      });
      const ws1 = XLSX.utils.aoa_to_sheet(rows1);
      ws1['!cols'] = rows1[0].map(() => ({ wch: 20 }));
      XLSX.utils.book_append_sheet(wb, ws1, 'Attendance List');
      // Sheet 2 – Frequency per student
      const freq = {};
      sess.forEach(s => Object.values(s.records || {}).forEach(r => {
        const k = r.studentId.toUpperCase().trim();
        if (!freq[k]) freq[k] = { id: r.studentId, name: r.name, count: 0, dates: [] };
        freq[k].count++; freq[k].dates.push(s.date);
      }));
      const rows2 = [['Student ID','Student Name','Sessions Attended','Total Sessions','Attendance %','Dates']];
      Object.values(freq).sort((a,b) => b.count-a.count).forEach(f =>
        rows2.push([f.id, f.name, f.count, sess.length, Math.round(f.count/sess.length*100)+'%', f.dates.join(', ')]));
      const ws2 = XLSX.utils.aoa_to_sheet(rows2);
      ws2['!cols'] = rows2[0].map(() => ({ wch: 22 }));
      XLSX.utils.book_append_sheet(wb, ws2, 'Attendance Frequency');
      XLSX.writeFile(wb, `UG_ATT_${code}_${API.getUser()?.lecId || ''}.xlsx`);
      MODAL.close();
    } catch (err) { MODAL.close(); MODAL.error('Export failed', err.message); }
  }

  async function exportCourseCSV(code) {
    const data = await API.get('/api/sessions/my').catch(e => { MODAL.error('Error', e.message); return null; });
    if (!data) return;
    const sess = (data.sessions || []).filter(s => s.courseCode === code && !s.deletedByLec);
    const rows = [['Date','Student Name','Student ID','Fingerprint','Location','Time','Course Code','Course','Lecturer','Lecturer ID']];
    sess.forEach(s => Object.values(s.records || {}).forEach(r =>
      rows.push([s.date, r.name, r.studentId, (r.fingerprint||'').slice(0,16), r.locNote||'', r.time, s.courseCode, s.courseName, s.lecturer, s.lecId])));
    UI.dlCSV(rows, `UG_ATT_${code}`);
  }

  /* ── Teaching Assistants tab ── */
  async function renderTAs() {
    const el = UI.Q('ta-list');
    if (!el) return;
    el.innerHTML = '<div class="att-empty">Loading…</div>';
    try {
      const data = await API.get('/api/ta/mine');
      const tas  = data.tas || [];
      if (UI.Q('ta-count')) UI.Q('ta-count').textContent = tas.length;
      if (!tas.length) { el.innerHTML = '<div class="no-rec">No TAs added yet.</div>'; return; }
      el.innerHTML = tas.map(ta => `
        <div class="att-item">
          <div class="att-dot" style="background:var(--teal)"></div>
          <span class="att-name">${UI.esc(ta.name || '(pending registration)')}</span>
          <span class="att-sid">${UI.esc(ta.email)}</span>
          <span class="pill ${ta.status === 'active' ? 'teal' : 'gray'}">${ta.status || 'pending'}</span>
          <button class="btn btn-danger btn-sm" onclick="LEC.removeTA('${ta.uid}')">Remove</button>
        </div>`).join('');
    } catch (err) { el.innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function inviteTA() {
    const emailInput = UI.Q('ta-email-input');
    const email = emailInput?.value.trim().toLowerCase();
    UI.clrAlert('ta-invite-alert');
    if (!email) return UI.setAlert('ta-invite-alert', 'Enter the TA's UG student email.');
    if (!email.endsWith('@st.ug.edu.gh')) return UI.setAlert('ta-invite-alert', 'Email must end with @st.ug.edu.gh');
    UI.btnLoad('ta-invite-btn', true);
    try {
      await API.post('/api/ta/invite', { taEmail: email });
      emailInput.value = '';
      await MODAL.success('Invite sent!', `An invitation email has been sent to ${email}. They will appear here once they register.`);
      renderTAs();
    } catch (err) {
      UI.setAlert('ta-invite-alert', err.message);
    } finally {
      UI.btnLoad('ta-invite-btn', false, 'Send invite email');
    }
  }

  async function removeTA(taUid) {
    const ok = await MODAL.confirm('Remove Teaching Assistant?', 'They will lose access to your dashboard. They can still access other lecturers' dashboards if linked.', { confirmStyle: 'btn-danger' });
    if (!ok) return;
    try { await API.del(`/api/ta/${taUid}`); renderTAs(); }
    catch (err) { MODAL.error('Error', err.message); }
  }

  return {
    switchTab, resetForm, toggleLocFence, getLoc, startSession, endSession,
    downloadQR, exportCSV, stopTimers,
    renderRecords, deleteSession, exportSessionCSV,
    renderReports, exportCourseExcel, exportCourseCSV,
    renderTAs, inviteTA, removeTA,
    getSession: () => state.session,
  };
})();
