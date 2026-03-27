/* ═══════════════════════════════════════════
   THEME — dark / light mode toggle
   Persisted to localStorage.
   All colours driven by CSS custom properties.
═══════════════════════════════════════════ */
'use strict';

const THEME = (() => {
  const KEY  = 'ug_qr_theme';
  const HTML = document.documentElement;
  const META = document.getElementById('theme-color-meta');

  function apply(t) {
    HTML.setAttribute('data-theme', t);
    localStorage.setItem(KEY, t);
    const icon = t === 'dark' ? '☀️' : '🌙';
    document.querySelectorAll('.theme-btn, .theme-fab').forEach(b => {
      if (b.textContent.trim().length <= 2) b.textContent = icon;
    });
    if (META) META.content = t === 'dark' ? '#18181b' : '#006b3f';
  }

  function init() {
    const saved = localStorage.getItem(KEY) ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    apply(saved);
  }

  return {
    init,
    toggle: () => apply(HTML.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'),
    set:    (t) => apply(t),
    get:    () => HTML.getAttribute('data-theme') || 'light',
  };
})();
