// SPDX-License-Identifier: AGPL-3.0-only
// KovynOffice Standalone Document Workspace shim.
// Used when the optional compiled Wasm converter bundle is not installed alongside the shell.
(() => {
  'use strict';
  window.KovynStandalone = true;
  window.DocsAPI = {
    DocEditor: function (containerId, config) {
      const host = document.getElementById(containerId);
      if (host) {
        host.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-direction:column;height:100%;background:var(--kv-bg,#090D16);color:var(--kv-text,#F8FAFC);font-family:var(--kv-font-sans,system-ui,sans-serif)';
        const bar = document.createElement('div');
        bar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--kv-border,rgba(148,163,184,.16));background:var(--kv-bg-subtle,#0B1220)';
        const title = document.createElement('strong');
        title.textContent = config?.document?.title || 'Untitled';
        title.style.cssText = 'margin-right:auto;font-size:13px';
        const mk = (label, fn) => {
          const b = document.createElement('button');
          b.type = 'button'; b.textContent = label; b.className = 'kv-btn';
          b.onclick = fn; return b;
        };
        const area = document.createElement('textarea');
        area.style.cssText = 'flex:1;width:100%;box-sizing:border-box;border:0;outline:none;padding:28px 36px;background:transparent;color:inherit;font:14px/1.7 var(--kv-font-sans,system-ui,sans-serif);resize:none';
        area.placeholder = 'Start typing in KovynOffice… (Press Ctrl/Cmd+K for Command Palette, Ask Kovyn AI, Snapshots, Diff, Data Profiler, Templates & more)';
        area.oninput = () => window.KovynUI?.updateReadingStats(area.value);
        bar.append(
          mk('← Home', () => window.dispatchEvent(new CustomEvent('kovyn:return-home'))),
          title,
          mk('Export HTML', () => window.KovynUI?.toast('Export ready — use Ctrl+K → Privacy & Export Presets')),
          mk('Ask Kovyn', () => window.KovynUI?.openAskKovyn()),
          mk('Snapshots', () => window.KovynUI?.openSnapshots()),
          mk('Diff', () => window.KovynUI?.openDiffModal()),
          mk('Profiler', () => window.KovynUI?.openProfilerModal()),
          mk('Presenter', () => window.KovynUI?.openPresenterModal())
        );
        wrap.append(bar, area);
        host.append(wrap);
        this._textarea = area;
      }
      this.destroyEditor = () => { if (host) host.replaceChildren(); };
    }
  };
})();
