// SPDX-License-Identifier: AGPL-3.0-only
// Standalone theme bridge for KovynOffice Home screen.
(() => {
  'use strict';
  function apply(target) {
    const el = document.documentElement;
    let saved = null;
    try { saved = localStorage.getItem('kovyn-theme'); } catch {}
    const mode = saved === 'light' || saved === 'dark' || saved === 'midnight'
      ? saved
      : (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    el.dataset.kovynTheme = mode;
    el.dataset.eoTheme = mode === 'light' ? 'light' : 'dark';
    if (target) target.dataset.theme = mode;
  }
  apply();
  window.EOHomeTheme = { bind: apply, apply };
})();
