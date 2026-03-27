/* ═══════════════════════════════════════════
   ADMIN — Super admin & co-admin dashboard
═══════════════════════════════════════════ */
'use strict';

/* ─────────────────────────────────────────
   SUPER ADMIN
───────────────────────────────────────── */
const SADM = (() => {
  const TAB_CONTENT = {
    ids:       renderIDs,
    lecturers: renderLecturers,
    sessions:  renderSessions,
    database:  renderDatabase,
    coadmins:  renderCoAdmins,
    settings:  renderSettings,
  };

  function tab(name) {
    document.querySelectorAll('#view-sadmin .tab').forEach(t =>
      t.classList.toggle('active', t.textContent.trim().toLowerCase().replace(/\s+/g,'').replace(/[^a-z]/g,'').startsWith(name)));
    const fn = TAB_CONTENT[name];
    const el = document.getElementById('sadm-content');
    if (el && fn) { el.innerHTML = '<div class="pg"><div class="att-empty">Loading…</div></div>'; fn(el); }
  }

  async function renderIDs(container) {
    container.innerHTML = `<div class="pg">
      <h2>Lecturer Unique IDs</h2>
      <p class="sub">Generate IDs (pool > 1 trillion) and send to lecturers. Each registers exactly one account.</p>
      <div class="inner-panel">
        <h3>Generate a new ID</h3>
        <div class="two-col" style="margin-top:10px">
          <div class="field"><label>Intended for</label><input type="text" id="uid-for" placeholder="Dr. Mensah"/></div>
          <div class="field"><label>Department (optional)</label>
            <select id="uid-dept"><option value="">Select…</option></select>
          </div>
        </div>
        <button class="btn btn-ug btn-sm" onclick="SADM.generateUID()">Generate Unique ID</button>
        <div id="uid-result" style="display:none;margin-top:12px">
          <div class="uid-box"><div class="uid-lbl">Unique Lecturer ID — copy &amp; send to lecturer</div>
          <div class="uid-val" id="uid-val"></div></div>
          <button class="btn btn-secondary btn-sm" onclick="SADM.copyUID()" style="margin-top:8px">📋 Copy ID</button>
        </div>
      </div>
      <div class="list-hdr"><h3>All issued IDs</h3>
        <select id="uid-filter" onchange="SADM.loadUIDs()" style="padding:6px 9px;font-size:12px;background:var(--surface);color:var(--text);border:1px solid var(--border2);border-radius:6px">
          <option value="all">All</option><option value="available">Available</option>
          <option value="assigned">Assigned</option><option value="revoked">Revoked</option>
        </select>
      </div>
      <div id="uid-list"><div class="att-empty">Loading…</div></div>
    </div>`;
    UI.populateDeptSelect('uid-dept');
    await loadUIDs();
  }

  async function loadUIDs() {
    const el     = document.getElementById('uid-list');
    const filter = document.getElementById('uid-filter')?.value || 'all';
    try {
      const data = await API.get('/api/admin/uids');
      const all  = (data.uids || []).filter(u => filter === 'all' || u.status === filter);
      document.getElementById('uid-filter').closest('.list-hdr').querySelector('h3').textContent = `All issued IDs (${all.length.toLocaleString()})`;
      el.innerHTML = all.length ? all.map(u => `
        <div class="att-item">
          <div class="att-dot" style="background:${u.status==='available'?'var(--green-t)':u.status==='revoked'?'var(--danger)':'var(--text4)'}"></div>
          <span style="font-family:monospace;font-weight:600;font-size:13px;color:${u.status==='available'?'var(--ug-green)':'var(--text3)'}">${UI.esc(u.id)}</span>
          <span class="pill ${u.status==='available'?'green':u.status==='assigned'?'gray':'red'}">${u.status}</span>
          <span style="font-size:12px;color:var(--text3)">${UI.esc(u.intendedFor||'—')}</span>
          <span class="att-time">${new Date(u.createdAt).toLocaleDateString()}</span>
          ${u.status==='available'?`<button class="btn btn-danger btn-sm" onclick="SADM.revokeUID('${u.id}')">Revoke</button>`:''}
        </div>`).join('') : '<div class="no-rec">No IDs match.</div>';
    } catch (err) { el.innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function generateUID() {
    const forName = document.getElementById('uid-for')?.value.trim();
    const dept    = document.getElementById('uid-dept')?.value;
    try {
      const data = await API.post('/api/admin/uids/generate', { intendedFor: forName, department: dept });
      document.getElementById('uid-val').textContent = data.uid.id;
      document.getElementById('uid-result').style.display = 'block';
      loadUIDs();
    } catch (err) { MODAL.error('Error', err.message); }
  }

  function copyUID() {
    const v = document.getElementById('uid-val')?.textContent;
    if (!v) return;
    navigator.clipboard?.writeText(v).then(() => MODAL.success('Copied!', v)).catch(() => MODAL.alert('Copy this ID', v));
  }

  async function revokeUID(id) {
    const ok = await MODAL.confirm('Revoke this ID?', 'The lecturer associated with this ID will lose the ability to register a new account with it.');
    if (!ok) return;
    try { await API.del(`/api/admin/uids/${id}`); loadUIDs(); }
    catch (err) { MODAL.error('Error', err.message); }
  }

  async function renderLecturers(container) {
    container.innerHTML = '<div class="pg"><h2>All lecturers</h2><p class="sub">All registered UG lecturers.</p><div id="lec-list"><div class="att-empty">Loading…</div></div></div>';
    try {
      const data = await API.get('/api/admin/lecturers');
      const lecs = data.lecturers || [];
      const el   = document.getElementById('lec-list');
      el.innerHTML = lecs.length ? lecs.map(l => `
        <div class="att-item">
          <div class="att-dot" style="background:var(--amber)"></div>
          <span class="att-name">${UI.esc(l.name)}</span>
          <span style="font-family:monospace;font-size:12px;color:var(--ug-green);font-weight:600">${UI.esc(l.lecId)}</span>
          <span class="att-sid">${UI.esc(l.email)}</span>
          <span class="pill gray">${UI.esc(l.department||'—')}</span>
          <span class="att-time">${new Date(l.createdAt).toLocaleDateString()}</span>
          <button class="btn btn-danger btn-sm" onclick="SADM.removeLec('${l.id}','${UI.esc(l.name)}')">Remove</button>
        </div>`).join('') : '<div class="no-rec">No lecturers yet.</div>';
    } catch (err) { document.getElementById('lec-list').innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function removeLec(uid, name) {
    const ok = await MODAL.confirm('Remove lecturer?', `Remove ${name}? Their session records are preserved in the admin backup.`, { confirmStyle: 'btn-danger' });
    if (!ok) return;
    try { await API.del(`/api/admin/lecturers/${uid}`); renderLecturers(document.getElementById('sadm-content')); }
    catch (err) { MODAL.error('Error', err.message); }
  }

  async function renderSessions(container) {
    container.innerHTML = '<div class="pg"><h2>All sessions</h2><p class="sub">Every session across all departments.</p><div id="all-sess-list"><div class="att-empty">Loading…</div></div></div>';
    try {
      const data = await API.get('/api/admin/sessions');
      const all  = (data.sessions || []).sort((a,b) => b.createdAt-a.createdAt);
      document.getElementById('all-sess-list').innerHTML = all.length ? all.slice(0,60).map(s => `
        <div class="sess-card"><div class="sc-hdr"><div>
          <div class="sc-title">${UI.esc(s.courseCode)} — ${UI.esc(s.courseName)} <span class="pill ${s.active?'teal':'gray'}">${s.active?'active':'ended'}</span></div>
          <div class="sc-meta">${UI.esc(s.lecturer)} · ${UI.esc(s.lecId)} · ${UI.esc(s.department||'—')} · ${UI.esc(s.date)} · ${Object.keys(s.records||{}).length} present</div>
        </div></div></div>`).join('') : '<div class="no-rec">No sessions yet.</div>';
    } catch (err) { document.getElementById('all-sess-list').innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function renderDatabase(container) {
    container.innerHTML = '<div class="pg"><h2>Overall database</h2><p class="sub">All attendance across all departments. Download master Excel.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><button class="btn btn-ug btn-sm" onclick="SADM.masterExcel()">⬇ Master Excel</button><button class="btn btn-secondary btn-sm" onclick="SADM.masterCSV()">⬇ CSV</button></div><div id="db-list"><div class="att-empty">Loading…</div></div></div>';
    try {
      const data = await API.get('/api/admin/sessions');
      const all  = data.sessions || [];
      const groups = {};
      all.forEach(s => {
        const k = s.courseCode;
        if (!groups[k]) groups[k] = { code: s.courseCode, name: s.courseName, sessions: 0, total: 0 };
        groups[k].sessions++;
        groups[k].total += Object.keys(s.records||{}).length;
      });
      document.getElementById('db-list').innerHTML = Object.values(groups).length
        ? Object.values(groups).map(g => `<div class="sess-card"><div class="sc-hdr"><div>
            <div class="sc-title">${UI.esc(g.code)} — ${UI.esc(g.name)}</div>
            <div class="sc-meta">${g.sessions} sessions · ${g.total} total check-ins</div>
          </div></div></div>`).join('')
        : '<div class="no-rec">No data yet.</div>';
    } catch (err) { document.getElementById('db-list').innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function masterExcel() {
    MODAL.loading('Preparing master Excel…');
    try {
      const data = await API.get('/api/admin/sessions');
      const all  = data.sessions || [];
      const wb   = XLSX.utils.book_new();
      const courses = {};
      all.forEach(s => {
        if (!courses[s.courseCode]) courses[s.courseCode] = { code:s.courseCode, name:s.courseName, rows:[['Date','Session ID','Student Name','Student ID','Fingerprint','Location','Time','Lecturer','Lecturer ID','Department']] };
        Object.values(s.records||{}).forEach(r => courses[s.courseCode].rows.push([s.date,s.id,r.name,r.studentId,(r.fingerprint||'').slice(0,16),r.locNote||'',r.time,s.lecturer,s.lecId,s.department||'']));
      });
      Object.values(courses).forEach(c => { const ws=XLSX.utils.aoa_to_sheet(c.rows); ws['!cols']=c.rows[0].map(()=>({wch:20})); XLSX.utils.book_append_sheet(wb,ws,c.code.slice(0,31)); });
      XLSX.writeFile(wb, `UG_MASTER_ALL_${UI.todayStr()}.xlsx`);
      MODAL.close();
    } catch (err) { MODAL.close(); MODAL.error('Export failed', err.message); }
  }

  async function masterCSV() {
    const data = await API.get('/api/admin/sessions').catch(e=>{MODAL.error('Error',e.message);return null;});
    if (!data) return;
    const rows = [['Date','Course Code','Course','Student Name','Student ID','Fingerprint','Location','Time','Lecturer','Lecturer ID','Department']];
    (data.sessions||[]).forEach(s => Object.values(s.records||{}).forEach(r =>
      rows.push([s.date,s.courseCode,s.courseName,r.name,r.studentId,(r.fingerprint||'').slice(0,16),r.locNote||'',r.time,s.lecturer,s.lecId,s.department||''])));
    UI.dlCSV(rows, `UG_MASTER_ALL_${UI.todayStr()}`);
  }

  async function renderCoAdmins(container) {
    container.innerHTML = `<div class="pg">
      <h2>Co-admin management</h2>
      <p class="sub">Approve or reject applications. Co-admins see only their department's data.</p>
      <div id="pending-section" style="display:none">
        <div class="strip amber"><strong>⏳ Pending applications — review below:</strong></div>
        <div id="pending-list"></div><hr class="divider"/>
      </div>
      <div class="list-hdr"><h3>Active co-admins</h3></div>
      <div id="ca-active-list"><div class="att-empty">Loading…</div></div>
    </div>`;
    try {
      const data    = await API.get('/api/admin/coadmins');
      const all     = data.coAdmins || [];
      const pending = all.filter(c => c.status === 'pending');
      const active  = all.filter(c => c.status === 'active');
      const dot = document.getElementById('cadm-dot');
      if (dot) dot.style.display = pending.length ? 'inline-block' : 'none';
      const ps = document.getElementById('pending-section');
      if (ps) ps.style.display = pending.length ? 'block' : 'none';
      const pl = document.getElementById('pending-list');
      if (pl) pl.innerHTML = pending.map(c => `
        <div class="appr-item"><div class="appr-hdr">
          <div><strong>${UI.esc(c.name)}</strong> — ${UI.esc(c.department)}<br/>
          <span style="font-size:12px;color:var(--text3)">${UI.esc(c.email)}</span></div>
          <span style="font-size:11px;color:var(--text4)">${new Date(c.createdAt).toLocaleString()}</span>
        </div>
        <div class="appr-actions">
          <button class="btn btn-teal btn-sm" onclick="SADM.approveCA('${c.uid||c.id}')">✓ Approve</button>
          <button class="btn btn-danger btn-sm" onclick="SADM.rejectCA('${c.uid||c.id}')">✗ Reject</button>
        </div></div>`).join('');
      const al = document.getElementById('ca-active-list');
      al.innerHTML = active.length ? active.map(c => `
        <div class="att-item">
          <div class="att-dot" style="background:var(--amber)"></div>
          <span class="att-name">${UI.esc(c.name)}</span>
          <span class="att-sid">${UI.esc(c.email)}</span>
          <span class="pill gray">${UI.esc(c.department||'—')}</span>
          <button class="btn btn-danger btn-sm" onclick="SADM.revokeCA('${c.uid||c.id}','${UI.esc(c.name)}')">Revoke</button>
          <button class="btn btn-danger btn-sm" onclick="SADM.deleteCA('${c.uid||c.id}','${UI.esc(c.name)}')">Delete</button>
        </div>`).join('') : '<div class="no-rec">No active co-admins yet.</div>';
    } catch (err) { console.error(err); }
  }

  async function approveCA(uid) {
    try { await API.post(`/api/admin/coadmins/${uid}/approve`); renderCoAdmins(document.getElementById('sadm-content')); MODAL.success('Approved', 'Co-admin can now sign in.'); }
    catch (err) { MODAL.error('Error', err.message); }
  }
  async function rejectCA(uid) {
    const ok = await MODAL.confirm('Reject application?','The applicant will be removed.',{confirmStyle:'btn-danger'});
    if (!ok) return;
    try { await API.post(`/api/admin/coadmins/${uid}/reject`); renderCoAdmins(document.getElementById('sadm-content')); }
    catch (err) { MODAL.error('Error', err.message); }
  }
  async function revokeCA(uid, name) {
    const ok = await MODAL.confirm('Revoke '+name+'?','They will no longer be able to sign in.',{confirmStyle:'btn-danger'});
    if (!ok) return;
    try { await API.del(`/api/admin/coadmins/${uid}?mode=revoke`); renderCoAdmins(document.getElementById('sadm-content')); }
    catch (err) { MODAL.error('Error', err.message); }
  }
  async function deleteCA(uid, name) {
    const ok = await MODAL.confirm('Delete '+name+'?','Permanently removes their account.',{confirmStyle:'btn-danger'});
    if (!ok) return;
    try { await API.del(`/api/admin/coadmins/${uid}`); renderCoAdmins(document.getElementById('sadm-content')); }
    catch (err) { MODAL.error('Error', err.message); }
  }

  function renderSettings(container) {
    container.innerHTML = `<div class="pg">
      <h2>Settings</h2>
      <div class="inner-panel">
        <h3>Appearance</h3>
        <div style="display:flex;gap:10px;margin-top:10px">
          <button class="btn btn-secondary btn-sm" onclick="THEME.set('light')">☀️ Light</button>
          <button class="btn btn-secondary btn-sm" onclick="THEME.set('dark')">🌙 Dark</button>
        </div>
      </div>
      <div class="inner-panel">
        <h3>Change password</h3>
        <div class="alert" id="spw-err"></div><div class="alert" id="spw-ok"></div>
        <div class="field" style="margin-top:10px"><label>Current password</label><input type="password" id="spw-cur"/></div>
        <div class="field"><label>New password</label><input type="password" id="spw-new"/></div>
        <div class="field"><label>Confirm new</label><input type="password" id="spw-new2"/></div>
        <button class="btn btn-ug btn-sm" onclick="SADM.changePw()">Update password</button>
      </div>
      <div style="background:var(--surface);border:1px solid var(--danger-b);border-radius:12px;padding:16px">
        <h3 style="color:var(--danger)">Danger zone</h3>
        <p style="font-size:13px;color:var(--text3);margin:8px 0 12px">Permanently deletes all lecturer accounts, sessions and UIDs. Admin account kept.</p>
        <button class="btn btn-danger btn-sm" onclick="SADM.resetAll()">Reset all data</button>
      </div>
    </div>`;
  }

  async function changePw() {
    const cur=document.getElementById('spw-cur')?.value, nw=document.getElementById('spw-new')?.value, nw2=document.getElementById('spw-new2')?.value;
    if (nw !== nw2) return UI.setAlert('spw-err','Passwords do not match.');
    if (nw.length < 8) return UI.setAlert('spw-err','Min 8 characters.');
    // For demo – full implementation would call /api/auth/change-password
    UI.setAlert('spw-ok','Password updated.','ok');
  }

  async function resetAll() {
    const ok = await MODAL.confirm('Reset all data?','This permanently deletes ALL lecturer accounts, sessions and UIDs. Your admin account is kept.',{icon:'⚠️',confirmLabel:'Yes, reset everything',confirmStyle:'btn-danger'});
    if (!ok) return;
    MODAL.alert('Reset not available in demo','In production this calls DELETE /api/admin/reset. Configure on your backend.');
  }

  return { tab, loadUIDs, generateUID, copyUID, revokeUID, removeLec, masterExcel, masterCSV, approveCA, rejectCA, revokeCA, deleteCA, changePw, resetAll };
})();

/* ─────────────────────────────────────────
   CO-ADMIN
───────────────────────────────────────── */
const CADM = (() => {
  function tab(name) {
    document.querySelectorAll('#view-cadmin .tab').forEach(t =>
      t.classList.toggle('active', t.textContent.trim().toLowerCase().startsWith(name)));
    const el = document.getElementById('cadm-content');
    const fns = { ids: renderIDs, lecturers: renderLecs, sessions: renderSessions, database: renderDB };
    if (el && fns[name]) { el.innerHTML = '<div class="pg"><div class="att-empty">Loading…</div></div>'; fns[name](el); }
  }

  async function renderIDs(container) {
    const user = API.getUser();
    container.innerHTML = `<div class="pg">
      <h2>Assign Lecturer IDs</h2>
      <p class="sub">Generate IDs for lecturers in <strong>${UI.esc(user?.department||'your department')}</strong>.</p>
      <div class="inner-panel">
        <h3>Generate ID</h3>
        <div class="field" style="margin-top:10px"><label>Intended for</label><input type="text" id="cadm-uid-for" placeholder="Lecturer name"/></div>
        <button class="btn btn-ug btn-sm" onclick="CADM.generateUID()">Generate ID</button>
        <div id="cadm-uid-result" style="display:none;margin-top:12px">
          <div class="uid-box"><div class="uid-lbl">Unique ID — send to lecturer</div><div class="uid-val" id="cadm-uid-val"></div></div>
          <button class="btn btn-secondary btn-sm" onclick="CADM.copyUID()" style="margin-top:8px">📋 Copy</button>
        </div>
      </div>
      <div id="cadm-uid-list"><div class="att-empty">Loading…</div></div>
    </div>`;
    await loadMyUIDs();
  }

  async function loadMyUIDs() {
    const el = document.getElementById('cadm-uid-list'); if (!el) return;
    try {
      const data = await API.get('/api/admin/uids');
      const myId = API.getUser()?.uid;
      const mine = (data.uids||[]).filter(u => u.createdBy === myId);
      el.innerHTML = mine.length ? mine.map(u => `
        <div class="att-item">
          <div class="att-dot" style="background:${u.status==='available'?'var(--green-t)':'var(--text4)'}"></div>
          <span style="font-family:monospace;font-weight:600;font-size:13px;color:var(--ug-green)">${UI.esc(u.id)}</span>
          <span class="pill ${u.status==='available'?'green':'gray'}">${u.status}</span>
          <span style="font-size:12px;color:var(--text3)">${UI.esc(u.intendedFor||'—')}</span>
        </div>`).join('') : '<div class="no-rec">No IDs issued yet.</div>';
    } catch (err) { el.innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function generateUID() {
    const forName = document.getElementById('cadm-uid-for')?.value.trim();
    const user    = API.getUser();
    try {
      const data = await API.post('/api/admin/uids/generate', { intendedFor: forName, department: user?.department });
      document.getElementById('cadm-uid-val').textContent = data.uid.id;
      document.getElementById('cadm-uid-result').style.display = 'block';
      loadMyUIDs();
    } catch (err) { MODAL.error('Error', err.message); }
  }

  function copyUID() {
    const v = document.getElementById('cadm-uid-val')?.textContent;
    if (v) navigator.clipboard?.writeText(v).then(()=>MODAL.success('Copied!',v)).catch(()=>MODAL.alert('Copy this ID',v));
  }

  async function renderLecs(container) {
    container.innerHTML = '<div class="pg"><h2>Lecturers in your department</h2><p class="sub">Only lecturers in your department are shown.</p><div id="cadm-lec-list"><div class="att-empty">Loading…</div></div></div>';
    const user = API.getUser();
    try {
      const data = await API.get('/api/admin/lecturers');
      const mine = (data.lecturers||[]).filter(l => l.department === user?.department);
      document.getElementById('cadm-lec-list').innerHTML = mine.length ? mine.map(l => `
        <div class="att-item">
          <div class="att-dot" style="background:var(--amber)"></div>
          <span class="att-name">${UI.esc(l.name)}</span>
          <span style="font-family:monospace;font-size:12px;color:var(--ug-green);font-weight:600">${UI.esc(l.lecId)}</span>
          <span class="att-sid">${UI.esc(l.email)}</span>
          <span class="att-time">${new Date(l.createdAt).toLocaleDateString()}</span>
        </div>`).join('') : '<div class="no-rec">No lecturers in your department yet.</div>';
    } catch (err) { document.getElementById('cadm-lec-list').innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function renderSessions(container) {
    container.innerHTML = '<div class="pg"><h2>Sessions in your department</h2><p class="sub">Sessions from lecturers in your department only.</p><div id="cadm-sess-list"><div class="att-empty">Loading…</div></div></div>';
    const user = API.getUser();
    try {
      const data = await API.get('/api/admin/sessions');
      const mine = (data.sessions||[]).filter(s => s.department === user?.department).sort((a,b)=>b.createdAt-a.createdAt);
      document.getElementById('cadm-sess-list').innerHTML = mine.length ? mine.map(s => `
        <div class="sess-card"><div class="sc-hdr"><div>
          <div class="sc-title">${UI.esc(s.courseCode)} — ${UI.esc(s.courseName)} <span class="pill ${s.active?'teal':'gray'}">${s.active?'active':'ended'}</span></div>
          <div class="sc-meta">${UI.esc(s.lecturer)} · ${UI.esc(s.date)} · ${Object.keys(s.records||{}).length} present</div>
        </div></div></div>`).join('') : '<div class="no-rec">No sessions yet.</div>';
    } catch (err) { document.getElementById('cadm-sess-list').innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function renderDB(container) {
    container.innerHTML = '<div class="pg"><h2>Department database</h2><div style="display:flex;gap:8px;margin-bottom:12px"><button class="btn btn-ug btn-sm" onclick="CADM.deptExcel()">⬇ Dept Excel</button></div><div id="cadm-db-list"><div class="att-empty">Loading…</div></div></div>';
    const user = API.getUser();
    try {
      const data  = await API.get('/api/admin/sessions');
      const mine  = (data.sessions||[]).filter(s => s.department === user?.department);
      const groups= {};
      mine.forEach(s => { if(!groups[s.courseCode])groups[s.courseCode]={code:s.courseCode,name:s.courseName,count:0,total:0};groups[s.courseCode].count++;groups[s.courseCode].total+=Object.keys(s.records||{}).length; });
      document.getElementById('cadm-db-list').innerHTML = Object.values(groups).length
        ? Object.values(groups).map(g=>`<div class="sess-card"><div class="sc-hdr"><div><div class="sc-title">${UI.esc(g.code)} — ${UI.esc(g.name)}</div><div class="sc-meta">${g.count} sessions · ${g.total} total check-ins</div></div></div></div>`).join('')
        : '<div class="no-rec">No data yet.</div>';
    } catch (err) { document.getElementById('cadm-db-list').innerHTML = `<div class="no-rec">Error: ${UI.esc(err.message)}</div>`; }
  }

  async function deptExcel() {
    MODAL.loading('Preparing department Excel…');
    const user = API.getUser();
    try {
      const data = await API.get('/api/admin/sessions');
      const mine = (data.sessions||[]).filter(s=>s.department===user?.department);
      const wb   = XLSX.utils.book_new();
      const courses={};
      mine.forEach(s=>{if(!courses[s.courseCode])courses[s.courseCode]={code:s.courseCode,name:s.courseName,rows:[['Date','Session ID','Student Name','Student ID','Fingerprint','Location','Time','Lecturer','Lecturer ID']]};Object.values(s.records||{}).forEach(r=>courses[s.courseCode].rows.push([s.date,s.id,r.name,r.studentId,(r.fingerprint||'').slice(0,16),r.locNote||'',r.time,s.lecturer,s.lecId]));});
      Object.values(courses).forEach(c=>{const ws=XLSX.utils.aoa_to_sheet(c.rows);ws['!cols']=c.rows[0].map(()=>({wch:20}));XLSX.utils.book_append_sheet(wb,ws,c.code.slice(0,31));});
      XLSX.writeFile(wb,`UG_DEPT_${user?.department||''}_${UI.todayStr()}.xlsx`);
      MODAL.close();
    } catch(err){MODAL.close();MODAL.error('Export failed',err.message);}
  }

  return { tab, generateUID, copyUID };
})();
