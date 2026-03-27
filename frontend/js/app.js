/* ═══════════════════════════════════════════
   APP — Bootstrap, routing, view activation
   This file runs last (all modules are loaded).
═══════════════════════════════════════════ */
'use strict';

const APP = (() => {

  /* ── View routing ── */
  function goTo(view) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const el = document.getElementById('view-' + view);
    if (el) el.classList.add('active');
    window.scrollTo(0, 0);
    // When navigating to admin login, check setup state
    if (view === 'admin-login') _checkAdminSetup();
  }

  /* ── Admin login page: show setup form vs login form ── */
  async function _checkAdminSetup() {
    try {
      const data = await API.authStatus();
      if (!data.superAdminExists) {
        // First time ever — show setup form, hide login
        document.getElementById('al-setup').style.display = 'block';
        document.getElementById('al-login').style.display = 'none';
        document.getElementById('al-title').textContent = 'Create Admin Account';
        document.getElementById('al-sub').textContent   = 'First-time setup — this form appears only once.';
      } else {
        // Super admin exists — show only the login form (no "super admin" hint)
        document.getElementById('al-setup').style.display = 'none';
        document.getElementById('al-login').style.display = 'block';
        document.getElementById('al-title').textContent = 'Admin Portal';
        document.getElementById('al-sub').textContent   = 'Sign in with your admin credentials';
      }
    } catch {
      // Network error fallback — show login form anyway
      document.getElementById('al-setup').style.display = 'none';
      document.getElementById('al-login').style.display = 'block';
    }
  }

  /* ── Activate super admin or co-admin dashboard ── */
  async function activateAdmin(user) {
    if (user.role === 'superAdmin') {
      document.getElementById('sadm-name-tb').textContent = user.name || 'Administrator';
      goTo('sadmin');
      SADM.tab('ids');
    } else if (user.role === 'coAdmin') {
      document.getElementById('cadm-tb-name').textContent = user.name || 'Co-Admin';
      const deptLbl = document.getElementById('cadm-dept-lbl');
      if (deptLbl) deptLbl.textContent = user.department || '';
      goTo('cadmin');
      CADM.tab('ids');
    }
  }

  /* ── Activate lecturer or TA dashboard ── */
  async function activateLecturer(user) {
    const isTA    = user.role === 'ta';
    const lec     = user;
    const tbTitle = document.getElementById('lec-tb-title');
    const pill    = document.getElementById('lec-role-pill');

    document.getElementById('lec-tb-name').textContent = lec.name || lec.email;
    if (tbTitle) tbTitle.textContent = isTA ? 'Teaching Assistant Dashboard' : 'Lecturer Dashboard';
    if (pill)   { pill.textContent = isTA ? 'Teaching Assistant' : 'Lecturer'; pill.className = isTA ? 'rpill rpill-teal' : 'rpill rpill-ug'; }

    // Only lecturers see the TA tab
    const taTab = document.getElementById('ta-tab');
    if (taTab) taTab.style.display = isTA ? 'none' : 'inline-block';

    // Populate form
    const lecnameEl = document.getElementById('l-lecname');
    if (lecnameEl) lecnameEl.value = lec.name || lec.email;
    const lecidEl   = document.getElementById('lecid-val');
    if (lecidEl)   lecidEl.textContent = lec.lecId || (isTA ? 'Teaching Assistant' : '—');

    goTo('lecturer');
    LEC.resetForm();
  }

  /* ── Boot ── */
  async function boot() {
    // Apply saved theme first (prevents flash)
    THEME.init();

    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    // Offline banner
    window.addEventListener('online',  () => {
      const b = document.getElementById('offline-bar'); if (b) b.style.display = 'none';
    });
    window.addEventListener('offline', () => {
      const b = document.getElementById('offline-bar'); if (b) b.style.display = 'block';
    });
    if (!navigator.onLine) {
      const b = document.getElementById('offline-bar'); if (b) b.style.display = 'block';
    }

    // Populate all department selects on page
    ['ls-dept','ca-dept'].forEach(id => UI.populateDeptSelect(id));

    // QR scan route — student arrived via scanned link
    const params = new URLSearchParams(location.search);
    const ci     = params.get('ci');
    if (ci) {
      goTo('stu-checkin');
      await STU.init(ci);
      return;
    }

    // TA signup route — arrived via invite email link
    const hash = location.hash;
    if (hash === '#ta-signup') {
      // Pre-fill invite code from URL if present
      const code = params.get('code');
      if (code && document.getElementById('ts-code')) {
        document.getElementById('ts-code').value = code.toUpperCase();
      }
      goTo('ta-signup');
      return;
    }

    // Restore session for all roles
    const user = API.getUser();
    const token = API.getAccess();
    if (user && token) {
      try {
        // Quick token validation via refresh
        await API.post('/api/auth/refresh', { refreshToken: API.getRefresh() })
          .then(d => { if (d.access) API.saveTokens(d.access, null); })
          .catch(() => {});

        if (user.role === 'superAdmin' || user.role === 'coAdmin') {
          await activateAdmin(user); return;
        }
        if (user.role === 'lecturer' || user.role === 'ta') {
          await activateLecturer(user); return;
        }
      } catch {}
    }

    goTo('landing');
  }

  // Run on DOMContentLoaded
  window.addEventListener('DOMContentLoaded', boot);

  return { goTo, activateAdmin, activateLecturer };
})();
