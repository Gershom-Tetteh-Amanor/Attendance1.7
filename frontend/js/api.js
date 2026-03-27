/* ═══════════════════════════════════════════
   API — Authenticated HTTP client
   • Adds Bearer token to every request
   • Auto-refreshes expired access tokens
   • Centralises error handling
═══════════════════════════════════════════ */
'use strict';

const API = (() => {
  const BASE = () => CONFIG.API_BASE;

  /* ── Token helpers ── */
  const getAccess  = () => localStorage.getItem(CONFIG.TOKEN_KEY);
  const getRefresh = () => localStorage.getItem(CONFIG.REFRESH_KEY);
  const saveTokens = (access, refresh) => {
    if (access)  localStorage.setItem(CONFIG.TOKEN_KEY,   access);
    if (refresh) localStorage.setItem(CONFIG.REFRESH_KEY, refresh);
  };
  const clearTokens = () => {
    localStorage.removeItem(CONFIG.TOKEN_KEY);
    localStorage.removeItem(CONFIG.REFRESH_KEY);
    localStorage.removeItem(CONFIG.USER_KEY);
  };
  const saveUser = u => localStorage.setItem(CONFIG.USER_KEY, JSON.stringify(u));
  const getUser  = () => { try { return JSON.parse(localStorage.getItem(CONFIG.USER_KEY)); } catch { return null; } };

  /* ── Refresh token ── */
  let refreshing = null;
  async function refresh() {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      const rt = getRefresh();
      if (!rt) throw new Error('No refresh token.');
      const res = await fetch(`${BASE()}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      const data = await res.json();
      if (!data.success) throw new Error('Session expired. Please sign in again.');
      saveTokens(data.access, null);
      return data.access;
    })();
    try { return await refreshing; } finally { refreshing = null; }
  }

  /* ── Core request ── */
  async function request(method, path, body, opts = {}) {
    const makeReq = async (token) => {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${BASE()}${path}`, {
        method,
        headers,
        body: body != null ? JSON.stringify(body) : undefined,
        ...opts,
      });
      return res;
    };

    let res = await makeReq(getAccess());

    /* If 401, try refreshing once */
    if (res.status === 401 && getRefresh()) {
      try {
        const newToken = await refresh();
        res = await makeReq(newToken);
      } catch {
        clearTokens();
        /* Redirect to landing if session fully expired */
        if (typeof APP !== 'undefined') APP.goTo('landing');
        throw new Error('Session expired. Please sign in again.');
      }
    }

    const data = await res.json().catch(() => ({ success: false, error: res.statusText }));
    if (!data.success && res.status >= 400) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  /* ── Public methods ── */
  return {
    get:    (path)        => request('GET',    path),
    post:   (path, body)  => request('POST',   path, body),
    put:    (path, body)  => request('PUT',    path, body),
    del:    (path)        => request('DELETE', path),

    saveTokens, saveUser, getUser, clearTokens, getAccess, getRefresh,

    /** Check whether super admin account exists (public, no token needed) */
    authStatus: async () => {
      const res = await fetch(`${BASE()}/api/auth/status`);
      return res.json();
    },
  };
})();
