// SPDX-License-Identifier: AGPL-3.0-only
// Lightweight standalone operation helper shim.
(() => {
  'use strict';
  window.EOOperation = {
    create() { return { phase: 'ready', cancel() {}, dispose() {} }; }
  };
})();
