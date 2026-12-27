// SPDX-License-Identifier: AGPL-3.0-only
// Lightweight standalone format-dialog shim.
(() => {
  'use strict';
  window.EOFormatDialog = { open() { return Promise.resolve(null); } };
})();
