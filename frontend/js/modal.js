/* ═══════════════════════════════════════════
   MODAL — Replaces browser alert/confirm/prompt
   All pop-ups are styled, themed, accessible.
   Usage:
     await MODAL.alert('Title', 'Message')
     const ok = await MODAL.confirm('Delete?', 'This cannot be undone.')
     const val = await MODAL.prompt('Enter name', 'Default value')
     MODAL.loading('Saving…')   // shows spinner
     MODAL.close()
═══════════════════════════════════════════ */
'use strict';

const MODAL = (() => {
  const overlay  = () => document.getElementById('modal-overlay');
  const box      = () => document.getElementById('modal-box');
  const iconEl   = () => document.getElementById('modal-icon');
  const titleEl  = () => document.getElementById('modal-title');
  const msgEl    = () => document.getElementById('modal-msg');
  const inputEl  = () => document.getElementById('modal-input');
  const actionsEl= () => document.getElementById('modal-actions');

  function show({ icon = '', title = '', msg = '', actions = [], showInput = false, inputPlaceholder = '', inputDefault = '' }) {
    iconEl().textContent     = icon;
    titleEl().textContent    = title;
    msgEl().innerHTML        = msg;
    actionsEl().innerHTML    = '';
    inputEl().style.display  = showInput ? 'block' : 'none';
    if (showInput) {
      inputEl().placeholder  = inputPlaceholder;
      inputEl().value        = inputDefault;
      setTimeout(() => inputEl().focus(), 100);
    }
    actions.forEach(({ label, style, cb }) => {
      const btn = document.createElement('button');
      btn.className   = `btn ${style || 'btn-secondary'}`;
      btn.textContent = label;
      btn.onclick     = cb;
      actionsEl().appendChild(btn);
    });
    overlay().style.display = 'flex';
    // Trap focus
    const firstBtn = actionsEl().querySelector('button');
    if (firstBtn) setTimeout(() => firstBtn.focus(), 120);
    // Close on overlay click
    overlay().onclick = e => { if (e.target === overlay()) close(); };
    // Close on Escape
    document.addEventListener('keydown', escHandler);
  }

  function close() {
    overlay().style.display = 'none';
    document.removeEventListener('keydown', escHandler);
  }

  function escHandler(e) {
    if (e.key === 'Escape') close();
  }

  return {
    close,

    /** Simple info/success/error alert — returns Promise that resolves on OK */
    alert(title, msg, { icon = 'ℹ️', btnLabel = 'OK', btnStyle = 'btn-ug' } = {}) {
      return new Promise(resolve => {
        show({
          icon, title, msg,
          actions: [{ label: btnLabel, style: btnStyle, cb: () => { close(); resolve(); } }],
        });
      });
    },

    /** Success alert */
    success(title, msg = '') {
      return this.alert(title, msg, { icon: '✅', btnLabel: 'Great!', btnStyle: 'btn-ug' });
    },

    /** Error alert */
    error(title, msg = '') {
      return this.alert(title, msg, { icon: '❌', btnLabel: 'OK', btnStyle: 'btn-danger' });
    },

    /** Yes/No confirm — resolves true (confirm) or false (cancel) */
    confirm(title, msg = '', { icon = '⚠️', confirmLabel = 'Confirm', cancelLabel = 'Cancel', confirmStyle = 'btn-danger' } = {}) {
      return new Promise(resolve => {
        show({
          icon, title, msg,
          actions: [
            { label: cancelLabel,  style: 'btn-secondary', cb: () => { close(); resolve(false); } },
            { label: confirmLabel, style: confirmStyle,     cb: () => { close(); resolve(true);  } },
          ],
        });
      });
    },

    /** Prompt — resolves with the typed string, or null if cancelled */
    prompt(title, msg = '', { icon = '📝', placeholder = '', defaultValue = '', confirmLabel = 'Submit', cancelLabel = 'Cancel' } = {}) {
      return new Promise(resolve => {
        show({
          icon, title, msg,
          showInput: true, inputPlaceholder: placeholder, inputDefault: defaultValue,
          actions: [
            { label: cancelLabel, style: 'btn-secondary', cb: () => { close(); resolve(null); } },
            { label: confirmLabel, style: 'btn-ug', cb: () => {
              const val = document.getElementById('modal-input')?.value?.trim() || '';
              close(); resolve(val);
            }},
          ],
        });
        // Submit on Enter
        document.getElementById('modal-input').onkeydown = e => {
          if (e.key === 'Enter') {
            const val = e.target.value.trim();
            close(); resolve(val);
          }
        };
      });
    },

    /** Spinner modal — call MODAL.close() when done */
    loading(msg = 'Please wait…') {
      show({
        icon: '<span style="display:inline-block;width:32px;height:32px;border:3px solid rgba(0,107,63,.3);border-top-color:var(--ug-green);border-radius:50%;animation:spin .7s linear infinite"></span>',
        title: msg, msg: '', actions: [],
      });
      iconEl().innerHTML = iconEl().textContent; // allow HTML
    },

    /** Department picker — returns selected department string or null */
    pickDepartment(title = 'Select your department') {
      return new Promise(resolve => {
        const opts = CONFIG.UG_DEPARTMENTS.map(d =>
          `<option value="${d}">${d}</option>`
        ).join('');
        show({
          icon: '🏛️', title, msg: '',
          actions: [
            { label: 'Cancel', style: 'btn-secondary', cb: () => { close(); resolve(null); } },
            { label: 'Select', style: 'btn-ug', cb: () => {
              const sel = document.getElementById('modal-dept-sel');
              const val = sel?.value || '';
              close(); resolve(val || null);
            }},
          ],
        });
        // Inject select after modal opens
        msgEl().innerHTML = `
          <select id="modal-dept-sel" style="width:100%;padding:10px 12px;border:1px solid var(--border2);border-radius:8px;font-size:14px;background:var(--surface);color:var(--text);margin-bottom:4px">
            <option value="">Choose department…</option>${opts}
          </select>`;
      });
    },
  };
})();
