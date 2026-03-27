/* ═══════════════════════════════════════════
   UI — DOM helper utilities
═══════════════════════════════════════════ */
'use strict';

const UI = (() => {
  const Q = id => document.getElementById(id);

  /** Show/hide an alert div */
  function setAlert(id, msg, type = 'err') {
    const el = Q(id);
    if (!el) return;
    el.textContent = msg;
    el.className   = `alert ${type} show`;
  }
  function clrAlert(id) { const el = Q(id); if (el) el.className = 'alert'; }

  /** Button loading state */
  function btnLoad(id, loading, label) {
    const b = Q(id);
    if (!b) return;
    b.disabled = loading;
    if (loading) {
      b.dataset.orig = b.textContent;
      b.innerHTML = '<span class="spin"></span>Please wait…';
    } else {
      b.textContent = label || b.dataset.orig || 'Submit';
    }
  }

  /** Toggle password visibility */
  function tgEye(inputId, btn) {
    const el = Q(inputId);
    if (!el) return;
    el.type       = el.type === 'password' ? 'text' : 'password';
    btn.textContent = el.type === 'password' ? '👁' : '🙈';
  }

  /** Populate a <select> with UG departments */
  function populateDeptSelect(selectId) {
    const sel = Q(selectId);
    if (!sel) return;
    sel.innerHTML = '<option value="">Select department…</option>' +
      CONFIG.UG_DEPARTMENTS.map(d => `<option value="${d}">${d}</option>`).join('');
  }

  /** Format duration from minutes */
  function fmtDur(m) {
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${h}h ${r}min` : `${h}h`;
  }

  /** Today as "DD Mon YYYY" */
  function todayStr() {
    return new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
  }

  /** Current time as "HH:MM:SS" */
  function nowTime() {
    return new Date().toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
  }

  /** Pad number */
  const pad = n => String(n).padStart(2, '0');

  /** Escape HTML */
  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /** Download CSV */
  function dlCSV(rows, filename) {
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a   = document.createElement('a');
    a.href    = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = filename.replace(/[^a-zA-Z0-9_-]/g, '_') + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** Haversine distance in metres */
  function haversine(lat1, lng1, lat2, lng2) {
    const R  = 6371000;
    const dL = (lat2 - lat1) * Math.PI / 180;
    const dG = (lng2 - lng1) * Math.PI / 180;
    const a  = Math.sin(dL/2)**2 +
               Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dG/2)**2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
  }

  /** URL-safe base64 encode / decode */
  const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
  const b64d = s => {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  };

  /** Show/hide element by id */
  const show = id => { const el = Q(id); if (el) el.style.display = 'block'; };
  const hide = id => { const el = Q(id); if (el) el.style.display = 'none';  };

  return {
    Q, setAlert, clrAlert, btnLoad, tgEye, populateDeptSelect,
    fmtDur, todayStr, nowTime, pad, esc, dlCSV, haversine,
    b64e, b64d, show, hide,
  };
})();
