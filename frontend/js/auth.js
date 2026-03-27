/* ═══════════════════════════════════════════
   AUTH — login / signup / logout for all roles
═══════════════════════════════════════════ */
'use strict';

const AUTH = (() => {
  /* ── Validate UG email domains ── */
  const isLecEmail = e => e.endsWith('.ug.edu.gh') || e.endsWith('@ug.edu.gh');
  const isTAEmail  = e => e.endsWith('@st.ug.edu.gh');

  /* ─────────────────────────────────────────
     SUPER ADMIN SETUP (one-time)
  ───────────────────────────────────────── */
  async function setupSuperAdmin() {
    const name  = UI.Q('sa-name')?.value.trim();
    const email = UI.Q('sa-email')?.value.trim().toLowerCase();
    const pass  = UI.Q('sa-pass')?.value;
    const pass2 = UI.Q('sa-pass2')?.value;
    UI.clrAlert('al-alert');
    if (!name || !email || !pass) return UI.setAlert('al-alert', 'All fields are required.');
    if (pass.length < 8)  return UI.setAlert('al-alert', 'Password must be at least 8 characters.');
    if (pass !== pass2)   return UI.setAlert('al-alert', 'Passwords do not match.');
    UI.btnLoad('sa-btn', true);
    try {
      const data = await API.post('/api/auth/setup-super-admin', { name, email, password: pass });
      API.saveTokens(data.access, data.refresh);
      API.saveUser(data.user);
      UI.btnLoad('sa-btn', false, 'Create admin account');
      await MODAL.success('Account created!', 'Your administrator account is ready.');
      APP.activateAdmin(data.user);
    } catch (err) {
      UI.btnLoad('sa-btn', false, 'Create admin account');
      UI.setAlert('al-alert', err.message);
    }
  }

  /* ─────────────────────────────────────────
     ADMIN LOGIN (super admin + co-admin share one form)
  ───────────────────────────────────────── */
  async function adminLogin() {
    const email = UI.Q('al-email')?.value.trim().toLowerCase();
    const pass  = UI.Q('al-pass')?.value;
    UI.clrAlert('al-alert');
    if (!email || !pass) return UI.setAlert('al-alert', 'Enter email and password.');
    UI.btnLoad('sa-btn', true); UI.btnLoad('al-login-btn', true);
    try {
      const data = await API.post('/api/auth/login', { email, password: pass });
      API.saveTokens(data.access, data.refresh);
      API.saveUser(data.user);
      await APP.activateAdmin(data.user);
    } catch (err) {
      UI.setAlert('al-alert', err.message);
    } finally {
      UI.btnLoad('sa-btn', false, 'Create admin account');
      UI.btnLoad('al-login-btn', false, 'Sign in');
    }
  }

  function adminLogout() {
    API.clearTokens();
    APP.goTo('landing');
  }

  /* ─────────────────────────────────────────
     CO-ADMIN APPLICATION
  ───────────────────────────────────────── */
  async function coAdminApply() {
    const name = UI.Q('ca-name')?.value.trim();
    const email = UI.Q('ca-email')?.value.trim().toLowerCase();
    const dept  = UI.Q('ca-dept')?.value;
    const pass  = UI.Q('ca-pass')?.value;
    const pass2 = UI.Q('ca-pass2')?.value;
    UI.clrAlert('ca-alert');
    if (!name || !email || !dept || !pass) return UI.setAlert('ca-alert', 'All fields are required.');
    if (pass.length < 8)  return UI.setAlert('ca-alert', 'Password must be at least 8 characters.');
    if (pass !== pass2)   return UI.setAlert('ca-alert', 'Passwords do not match.');
    UI.btnLoad('ca-btn', true);
    try {
      await API.post('/api/auth/co-admin-apply', { name, email, department: dept, password: pass });
      UI.btnLoad('ca-btn', false, 'Submit application');
      await MODAL.success('Application submitted!', 'The administrator will review your application. You can sign in once approved.');
      APP.goTo('admin-login');
    } catch (err) {
      UI.btnLoad('ca-btn', false, 'Submit application');
      UI.setAlert('ca-alert', err.message);
    }
  }

  /* ─────────────────────────────────────────
     LECTURER LOGIN
  ───────────────────────────────────────── */
  async function lecLogin() {
    const email = UI.Q('ll-email')?.value.trim().toLowerCase();
    const pass  = UI.Q('ll-pass')?.value;
    UI.clrAlert('ll-alert');
    if (!email || !pass) return UI.setAlert('ll-alert', 'Enter email and password.');
    if (!isLecEmail(email)) return UI.setAlert('ll-alert', 'Email must end with .ug.edu.gh');
    UI.btnLoad('ll-btn', true);
    try {
      const data = await API.post('/api/auth/login', { email, password: pass });
      if (data.user.role !== 'lecturer') throw new Error('Not a lecturer account.');
      API.saveTokens(data.access, data.refresh);
      API.saveUser(data.user);
      await APP.activateLecturer(data.user);
    } catch (err) {
      UI.setAlert('ll-alert', err.message);
    } finally {
      UI.btnLoad('ll-btn', false, 'Sign in');
    }
  }

  /* ─────────────────────────────────────────
     LECTURER SIGNUP
  ───────────────────────────────────────── */
  async function lecSignup() {
    const uid   = UI.Q('ls-uid')?.value.trim().toUpperCase();
    const name  = UI.Q('ls-name')?.value.trim();
    const email = UI.Q('ls-email')?.value.trim().toLowerCase();
    const dept  = UI.Q('ls-dept')?.value;
    const pass  = UI.Q('ls-pass')?.value;
    const pass2 = UI.Q('ls-pass2')?.value;
    UI.clrAlert('ls-alert');
    if (!uid || !name || !email || !dept || !pass) return UI.setAlert('ls-alert', 'All fields are required.');
    if (!isLecEmail(email)) return UI.setAlert('ls-alert', 'Email must end with .ug.edu.gh');
    if (pass.length < 8)  return UI.setAlert('ls-alert', 'Password must be at least 8 characters.');
    if (pass !== pass2)   return UI.setAlert('ls-alert', 'Passwords do not match.');
    UI.btnLoad('ls-btn', true);
    try {
      const data = await API.post('/api/auth/register-lecturer', {
        uniqueId: uid, name, email, department: dept, password: pass,
      });
      API.saveTokens(data.access, data.refresh);
      API.saveUser(data.user);
      UI.btnLoad('ls-btn', false, 'Create account');
      await MODAL.success('Account created!', `Welcome, ${name}. Your Lecturer ID is ${data.user.lecId}`);
      await APP.activateLecturer(data.user);
    } catch (err) {
      UI.btnLoad('ls-btn', false, 'Create account');
      UI.setAlert('ls-alert', err.message);
    }
  }

  function lecLogout() {
    LEC.stopTimers();
    API.clearTokens();
    APP.goTo('landing');
  }

  /* ─────────────────────────────────────────
     TEACHING ASSISTANT LOGIN
  ───────────────────────────────────────── */
  async function taLogin() {
    const email = UI.Q('tl-email')?.value.trim().toLowerCase();
    const pass  = UI.Q('tl-pass')?.value;
    UI.clrAlert('tl-alert');
    if (!email || !pass) return UI.setAlert('tl-alert', 'Enter email and password.');
    if (!isTAEmail(email)) return UI.setAlert('tl-alert', 'Email must end with @st.ug.edu.gh');
    UI.btnLoad('tl-btn', true);
    try {
      const data = await API.post('/api/auth/login', { email, password: pass });
      if (data.user.role !== 'ta') throw new Error('Not a Teaching Assistant account.');
      API.saveTokens(data.access, data.refresh);
      API.saveUser(data.user);
      await APP.activateLecturer(data.user); // TAs share lecturer dashboard
    } catch (err) {
      UI.setAlert('tl-alert', err.message);
    } finally {
      UI.btnLoad('tl-btn', false, 'Sign in');
    }
  }

  /* ─────────────────────────────────────────
     TEACHING ASSISTANT SIGNUP
  ───────────────────────────────────────── */
  async function taSignup() {
    const code  = UI.Q('ts-code')?.value.trim().toUpperCase();
    const name  = UI.Q('ts-name')?.value.trim();
    const email = UI.Q('ts-email')?.value.trim().toLowerCase();
    const pass  = UI.Q('ts-pass')?.value;
    const pass2 = UI.Q('ts-pass2')?.value;
    UI.clrAlert('ts-alert');
    if (!code || !name || !email || !pass) return UI.setAlert('ts-alert', 'All fields are required.');
    if (!isTAEmail(email)) return UI.setAlert('ts-alert', 'Email must end with @st.ug.edu.gh');
    if (pass.length < 8)  return UI.setAlert('ts-alert', 'Password must be at least 8 characters.');
    if (pass !== pass2)   return UI.setAlert('ts-alert', 'Passwords do not match.');
    UI.btnLoad('ts-btn', true);
    try {
      const data = await API.post('/api/auth/register-ta', {
        inviteCode: code, name, email, password: pass,
      });
      API.saveTokens(data.access, data.refresh);
      API.saveUser(data.user);
      UI.btnLoad('ts-btn', false, 'Create TA account');
      await MODAL.success('TA account created!', `Welcome, ${name}. You can now access your lecturer's dashboard.`);
      await APP.activateLecturer(data.user);
    } catch (err) {
      UI.btnLoad('ts-btn', false, 'Create TA account');
      UI.setAlert('ts-alert', err.message);
    }
  }

  return {
    setupSuperAdmin, adminLogin, adminLogout, coAdminApply,
    lecLogin, lecSignup, lecLogout,
    taLogin, taSignup,
  };
})();
