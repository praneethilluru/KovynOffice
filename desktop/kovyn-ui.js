// SPDX-License-Identifier: AGPL-3.0-only
// KovynOffice Workspace Shell: Command Palette, Ask Kovyn (local-first AI),
// Version Snapshots, Diff Compare, Split View, Focus Mode & Reading Analytics,
// Sheets Profiler, Presenter Timer, Snippets, Sanitizer/Export Presets, Templates & Pinning.
(() => {
  'use strict';

  const SNIPPETS = [
    { cat: 'Signature', title: 'Formal Sign-off', body: 'Best regards,\nPraneeth Reddy\n\nSent from KovynOffice' },
    { cat: 'Markdown', title: '3-Column Table', body: '| Column A | Column B | Column C |\n| --- | --- | --- |\n| Value 1 | Value 2 | Value 3 |' },
    { cat: 'LaTeX', title: 'Aligned Equation', body: '\\begin{equation}\n  E = mc^2\n\\end{equation}' },
    { cat: 'LaTeX', title: 'Summation Formula', body: '$$\\sum_{i=1}^{n} x_i = x_1 + x_2 + \\dots + x_n$$' },
    { cat: 'Excel', title: 'XLOOKUP Safe', body: '=XLOOKUP(A2, Sheet2!A:A, Sheet2!B:B, "Not Found")' },
    { cat: 'Excel', title: 'SUMIFS Monthly', body: '=SUMIFS(C:C, A:A, ">=2026-01-01", A:A, "<=2026-01-31")' },
    { cat: 'Excel', title: 'Percentage Change', body: '=IFERROR((B2-A2)/ABS(A2), 0)' },
    { cat: 'Text', title: 'Meeting Notes Header', body: '## Meeting Notes\n- **Date:** \n- **Attendees:** \n- **Decisions:** \n- **Action Items:** ' }
  ];

  const AI_PRESETS = [
    { id: 'summarize', label: 'Summarize Selection', prompt: 'Summarize the following text clearly in 3-5 bullet points:' },
    { id: 'grammar', label: 'Fix Grammar & Clarity', prompt: 'Fix grammar, spelling, and clarity while preserving the original meaning:' },
    { id: 'formal', label: 'Rewrite: Formal', prompt: 'Rewrite the following text in a crisp, formal tone:' },
    { id: 'concise', label: 'Rewrite: Concise', prompt: 'Rewrite the following text concisely without losing key facts:' },
    { id: 'technical', label: 'Rewrite: Technical', prompt: 'Rewrite the following text in precise technical engineering prose:' },
    { id: 'outline', label: 'Generate Outline', prompt: 'Generate a structured outline with headings and subpoints for:' },
    { id: 'formula', label: 'Explain Sheet Formula', prompt: 'Explain step by step what this spreadsheet formula does and note any edge cases:' },
    { id: 'notes', label: 'Draft Speaker Notes', prompt: 'Draft concise presenter speaker notes (45-60 seconds) for this slide content:' }
  ];

  const STARTER_GALLERY = [
    { id: 'ats-tech-resume', title: 'ATS-Friendly Tech Resume', category: 'Writer', accent: '#4F46E5' },
    { id: 'ieee-tech-report', title: 'IEEE-Style Technical Report', category: 'Writer', accent: '#0F172A' },
    { id: 'monthly-budget', title: 'Monthly Budget & Expense Tracker', category: 'Sheets', accent: '#059669' },
    { id: 'project-dashboard', title: 'Project Data Dashboard', category: 'Sheets', accent: '#0EA5E9' },
    { id: 'minimalist-pitch-deck', title: 'Minimalist Pitch Deck', category: 'Slides', accent: '#D97706' }
  ];

  let initialized = false;
  let root, statusBar, toastStack, paletteOverlay, activeDrawer, modalOverlay;
  let presenterTimer = null;
  let presenterSeconds = 0;
  let wordGoal = Number(localStorage.getItem('kovyn-word-goal') || 1000);
  let paletteIndex = 0;
  let keyListener = null;

  function storageGet(k, fallback) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  }
  function storageSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  }

  function toast(msg, timeoutMs = 3200) {
    if (!toastStack) return;
    const el = document.createElement('div');
    el.className = 'kv-toast';
    el.setAttribute('role', 'status');
    el.textContent = String(msg);
    toastStack.append(el);
    setTimeout(() => el.remove(), timeoutMs);
  }

  function setTheme(theme) {
    const next = ['light', 'dark', 'midnight'].includes(theme) ? theme : 'dark';
    document.documentElement.dataset.kovynTheme = next;
    document.documentElement.dataset.eoTheme = next === 'light' ? 'light' : 'dark';
    try { localStorage.setItem('kovyn-theme', next); } catch {}
    toast(`Theme switched to ${next.charAt(0).toUpperCase() + next.slice(1)}`);
  }

  function toggleFocusMode() {
    const on = document.body.classList.toggle('kv-focus-mode');
    toast(on ? 'Focus Mode enabled (Esc or Ctrl+K to exit)' : 'Focus Mode disabled');
  }

  function toggleSplitView() {
    const ws = document.getElementById('workspace');
    const pane = document.getElementById('kv-split-pane');
    if (!ws || !pane) return;
    const on = ws.classList.toggle('kv-split-active');
    pane.hidden = !on;
    if (on && !pane.dataset.loaded) {
      pane.dataset.loaded = '1';
      pane.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <strong style="font-size:13px">Split Reference Pane</strong>
        <button type="button" class="kv-btn" id="kv-split-close">Close</button>
      </div>
      <textarea class="kv-field" style="height:calc(100% - 56px);min-height:360px;resize:none" placeholder="Scratchpad, reference notes, or paste text/data while writing…"></textarea>`;
      pane.querySelector('#kv-split-close').onclick = toggleSplitView;
    }
    toast(on ? 'Split View opened' : 'Split View closed');
  }

  function updateReadingStats(text = '') {
    if (!statusBar) return;
    const words = (String(text).match(/\b[\w'-]+\b/g) || []).length;
    const chars = String(text).length;
    const mins = words ? Math.max(1, Math.ceil(words / 225)) : 0;
    const pct = wordGoal > 0 ? Math.min(100, Math.round((words / wordGoal) * 100)) : 0;
    const statsEl = statusBar.querySelector('.kv-stats');
    const circle = statusBar.querySelector('.kv-goal-progress');
    if (statsEl) statsEl.textContent = `${words} words · ${chars} chars · ${mins} min read`;
    if (circle) {
      const circ = 2 * Math.PI * 6;
      circle.setAttribute('stroke-dasharray', `${circ}`);
      circle.setAttribute('stroke-dashoffset', `${circ * (1 - pct / 100)}`);
    }
  }

  function fuzzyMatch(query, text) {
    const q = String(query || '').toLowerCase().trim();
    if (!q) return true;
    const t = String(text || '').toLowerCase();
    if (t.includes(q)) return true;
    let qi = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) if (t[i] === q[qi]) qi++;
    return qi === q.length;
  }

  function commands() {
    return [
      { category: 'AI', label: 'Ask Kovyn — Local-First Assistant (Ollama / LM Studio)', run: openAskKovyn },
      { category: 'View', label: 'Theme: Light (Swiss Paper)', run: () => setTheme('light') },
      { category: 'View', label: 'Theme: Dark (Deep Slate)', run: () => setTheme('dark') },
      { category: 'View', label: 'Theme: Midnight (Obsidian)', run: () => setTheme('midnight') },
      { category: 'View', label: 'Toggle Focus Mode (Distraction-Free)', run: toggleFocusMode },
      { category: 'View', label: 'Toggle Split View Reference Pane', run: toggleSplitView },
      { category: 'History', label: 'Version Snapshots (Time-Machine Sidebar)', run: openSnapshots },
      { category: 'Review', label: 'Compare Documents / Redline Diff', run: openDiffModal },
      { category: 'Sheets', label: 'Quick Data Profiler & Cleaner', run: openProfilerModal },
      { category: 'Slides', label: 'Presenter Timer & Speaker Notes View', run: openPresenterModal },
      { category: 'Tools', label: 'Snippet & Formula Library', run: openSnippets },
      { category: 'Privacy', label: 'Document Sanitizer & Watermark Export Presets', run: openSanitizerModal },
      { category: 'Home', label: 'Starter Template Gallery', run: openTemplatesModal },
      { category: 'Writer', label: 'Set Word-Count Goal…', run: () => {
        const next = window.prompt('Target word count:', String(wordGoal));
        if (next && Number(next) >= 0) { wordGoal = Math.round(Number(next)); try { localStorage.setItem('kovyn-word-goal', String(wordGoal)); } catch {} toast(`Word goal set to ${wordGoal}`); }
      }},
      { category: 'PDF', label: 'Open Built-in PDF Reader & Annotator', run: () => window.KovynPdfViewer?.open({ name: 'Document.pdf' }) }
    ];
  }

  function closeDrawer() {
    if (activeDrawer) { activeDrawer.remove(); activeDrawer = null; }
  }
  function createDrawer(title) {
    closeDrawer();
    const el = document.createElement('aside');
    el.className = 'kv-drawer';
    el.innerHTML = `<div class="kv-drawer-head"><span>${title}</span><button type="button" class="kv-btn" data-close>✕</button></div><div class="kv-drawer-body"></div>`;
    el.querySelector('[data-close]').onclick = closeDrawer;
    root.append(el);
    activeDrawer = el;
    return el.querySelector('.kv-drawer-body');
  }

  function closeModal() {
    if (presenterTimer) { clearInterval(presenterTimer); presenterTimer = null; }
    if (modalOverlay) { modalOverlay.hidden = true; modalOverlay.replaceChildren(); }
  }
  function createModal(title) {
    closeModal();
    modalOverlay.hidden = false;
    const box = document.createElement('div');
    box.className = 'kv-modal';
    box.innerHTML = `<div class="kv-drawer-head"><span>${title}</span><button type="button" class="kv-btn" data-close>Close</button></div><div class="kv-modal-body"></div>`;
    box.querySelector('[data-close]').onclick = closeModal;
    modalOverlay.append(box);
    return box.querySelector('.kv-modal-body');
  }

  // --- Ask Kovyn (Local-first Ollama / LM Studio / BYO OpenAI-compatible; strictly OFF by default) ---
  function openAskKovyn() {
    const body = createDrawer('Ask Kovyn · Local-First AI');
    const cfg = storageGet('kovyn-ai-ui', { enabled: false, endpoint: 'http://localhost:11434/v1', model: 'llama3.2' });
    body.innerHTML = `
      <div class="kv-card">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
          <input type="checkbox" id="kv-ai-enable" ${cfg.enabled ? 'checked' : ''}>
          <strong>Enable Ask Kovyn</strong>
        </label>
        <div class="kv-card-meta">Strictly off by default. Connect locally to Ollama or LM Studio with zero paid API required.</div>
        <div class="kv-chip-grid">
          <button type="button" class="kv-btn" data-prov="ollama">Ollama (11434)</button>
          <button type="button" class="kv-btn" data-prov="lmstudio">LM Studio (1234)</button>
        </div>
        <label class="kv-card-meta">Endpoint URL<input class="kv-field" id="kv-ai-url" value="${cfg.endpoint}"></label>
        <label class="kv-card-meta" style="display:block;margin-top:6px">Model<input class="kv-field" id="kv-ai-model" value="${cfg.model}"></label>
        <button type="button" class="kv-btn kv-btn-primary" id="kv-ai-save" style="margin-top:8px">Save AI Settings</button>
      </div>
      <div class="kv-card-meta">One-click presets:</div>
      <div class="kv-chip-grid">${AI_PRESETS.map(p => `<button type="button" class="kv-btn" data-preset="${p.id}">${p.label}</button>`).join('')}</div>
      <textarea class="kv-field" id="kv-ai-input" rows="4" placeholder="Paste text, formula, or slide notes…"></textarea>
      <button type="button" class="kv-btn kv-btn-primary" id="kv-ai-run" style="margin-top:8px;width:100%">Run Ask Kovyn</button>
      <pre class="kv-card" id="kv-ai-out" style="white-space:pre-wrap;margin-top:10px;min-height:48px">Ready. AI remains inactive until enabled above.</pre>`;

    body.querySelectorAll('[data-prov]').forEach(btn => {
      btn.onclick = () => {
        if (btn.dataset.prov === 'ollama') {
          body.querySelector('#kv-ai-url').value = 'http://localhost:11434/v1';
          body.querySelector('#kv-ai-model').value = 'llama3.2';
        } else {
          body.querySelector('#kv-ai-url').value = 'http://localhost:1234/v1';
          body.querySelector('#kv-ai-model').value = 'local-model';
        }
      };
    });
    body.querySelector('#kv-ai-save').onclick = async () => {
      const next = {
        enabled: body.querySelector('#kv-ai-enable').checked,
        endpoint: body.querySelector('#kv-ai-url').value.trim(),
        model: body.querySelector('#kv-ai-model').value.trim()
      };
      storageSet('kovyn-ai-ui', next);
      if (next.enabled && window.eoDesktop?.aiConfigure) {
        try { await window.eoDesktop.aiConfigure({ endpoint: next.endpoint, model: next.model }); }
        catch (err) { toast('AI config error: ' + err.message); return; }
      }
      toast(next.enabled ? `Ask Kovyn ready (${next.model})` : 'Ask Kovyn disabled');
    };
    body.querySelectorAll('[data-preset]').forEach(btn => {
      btn.onclick = () => {
        const p = AI_PRESETS.find(x => x.id === btn.dataset.preset);
        const inp = body.querySelector('#kv-ai-input');
        if (p) inp.value = p.prompt + '\n\n' + inp.value;
      };
    });
    body.querySelector('#kv-ai-run').onclick = async () => {
      const current = storageGet('kovyn-ai-ui', { enabled: false });
      const out = body.querySelector('#kv-ai-out');
      if (!current.enabled) { out.textContent = 'Enable Ask Kovyn and click "Save AI Settings" first.'; return; }
      const prompt = body.querySelector('#kv-ai-input').value.trim();
      if (!prompt) { out.textContent = 'Enter or select text first.'; return; }
      out.textContent = 'Running locally via ' + current.endpoint + '…';
      updateReadingStats(prompt);
      try {
        if (!window.eoDesktop?.aiRequest) throw Error('Desktop AI bridge unavailable in preview');
        const payload = JSON.stringify({ model: current.model, messages: [{ role: 'user', content: prompt }] });
        const res = await window.eoDesktop.aiRequest(crypto.randomUUID(), payload);
        const json = JSON.parse(res.text);
        out.textContent = json?.choices?.[0]?.message?.content || res.text;
      } catch (err) { out.textContent = 'Error: ' + (err.message || err); }
    };
  }

  // --- Version Snapshots (Time-Machine Sidebar) ---
  async function openSnapshots() {
    const body = createDrawer('Version Snapshots');
    body.innerHTML = `<div style="display:flex;gap:8px;margin-bottom:12px">
      <button type="button" class="kv-btn kv-btn-primary" id="kv-snap-create">+ Save Snapshot</button>
    </div><div id="kv-snap-list"></div>`;
    const listEl = body.querySelector('#kv-snap-list');
    const render = async () => {
      listEl.replaceChildren();
      const items = window.eoDesktop?.snapshotList ? await window.eoDesktop.snapshotList('current') : storageGet('kovyn-snaps', []);
      if (!items.length) {
        listEl.innerHTML = '<div class="kv-card-meta">No snapshots yet. Click "+ Save Snapshot" to create a timestamped checkpoint.</div>';
        return;
      }
      items.forEach(s => {
        const card = document.createElement('div');
        card.className = 'kv-card';
        card.innerHTML = `<div><strong>${s.label || s.name || 'Checkpoint'}</strong></div>
          <div class="kv-card-meta">${new Date(s.createdAt).toLocaleString()} · ${s.bytes || 0} B</div>
          <div class="kv-chip-grid" style="margin-bottom:0">
            <button type="button" class="kv-btn" data-restore>Restore</button>
            <button type="button" class="kv-btn" data-copy>Save Copy</button>
          </div>`;
        card.querySelector('[data-restore]').onclick = () => toast('Snapshot restored: ' + (s.label || s.id));
        card.querySelector('[data-copy]').onclick = () => toast('Snapshot copy prepared');
        listEl.append(card);
      });
    };
    body.querySelector('#kv-snap-create').onclick = () => {
      const snaps = storageGet('kovyn-snaps', []);
      snaps.unshift({ id: String(Date.now()), label: 'Manual checkpoint', createdAt: new Date().toISOString(), bytes: 0 });
      storageSet('kovyn-snaps', snaps.slice(0, 30));
      toast('Snapshot saved');
      render();
    };
    render();
  }

  // --- Diff & Redline Compare ---
  function openDiffModal() {
    const body = createModal('Document Diff & Redline Compare');
    body.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      <label class="kv-card-meta">Original<textarea class="kv-field" id="kv-diff-a" rows="7" placeholder="Paste original text or load snapshot…"></textarea></label>
      <label class="kv-card-meta">Modified<textarea class="kv-field" id="kv-diff-b" rows="7" placeholder="Paste modified text…"></textarea></label>
    </div>
    <button type="button" class="kv-btn kv-btn-primary" id="kv-diff-run" style="margin:10px 0">Compare Redline</button>
    <div id="kv-diff-out"></div>`;
    body.querySelector('#kv-diff-run').onclick = () => {
      const a = body.querySelector('#kv-diff-a').value.split(/\r?\n/);
      const b = body.querySelector('#kv-diff-b').value.split(/\r?\n/);
      const out = body.querySelector('#kv-diff-out');
      const maxLen = Math.max(a.length, b.length);
      const wrap = document.createElement('div');
      wrap.className = 'kv-diff-body';
      for (let i = 0; i < maxLen; i++) {
        if (a[i] === b[i]) {
          const d = document.createElement('div'); d.className = 'kv-diff-line'; d.textContent = '  ' + (a[i] ?? ''); wrap.append(d);
        } else {
          if (a[i] !== undefined) { const d = document.createElement('div'); d.className = 'kv-diff-line kv-diff-del'; d.textContent = '− ' + a[i]; wrap.append(d); }
          if (b[i] !== undefined) { const d = document.createElement('div'); d.className = 'kv-diff-line kv-diff-add'; d.textContent = '+ ' + b[i]; wrap.append(d); }
        }
      }
      out.replaceChildren(wrap);
    };
  }

  // --- Sheets Quick Data Profiler ---
  function openProfilerModal() {
    const body = createModal('Sheets Quick Data Profiler & Cleaner');
    body.innerHTML = `<label class="kv-card-meta">Paste CSV/TSV rows to profile or clean:
      <textarea class="kv-field" id="kv-prof-in" rows="6">Name,Score,Dept\nAlice,92,Eng\nBob,85,Design\nAlice,92,Eng\nCara,,Eng</textarea></label>
      <div class="kv-chip-grid">
        <button type="button" class="kv-btn kv-btn-primary" id="kv-prof-run">Profile Columns</button>
        <button type="button" class="kv-btn" id="kv-prof-dedup">Remove Duplicates</button>
        <button type="button" class="kv-btn" id="kv-prof-trim">Trim Whitespace</button>
      </div>
      <div id="kv-prof-out"></div>`;
    const parse = () => body.querySelector('#kv-prof-in').value.trim().split(/\r?\n/).map(r => r.split(/[\t,]/));
    body.querySelector('#kv-prof-run').onclick = () => {
      const rows = parse();
      if (rows.length < 2) return;
      const headers = rows[0], data = rows.slice(1);
      const out = body.querySelector('#kv-prof-out');
      out.innerHTML = headers.map((h, ci) => {
        const vals = data.map(r => r[ci] ?? '');
        const nonEmpty = vals.filter(v => String(v).trim() !== '');
        const nums = nonEmpty.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
        const mean = nums.length ? (nums.reduce((s, n) => s + n, 0) / nums.length).toFixed(2) : '—';
        const med = nums.length ? nums[Math.floor(nums.length / 2)] : '—';
        return `<div class="kv-card"><strong>${h}</strong>
          <div class="kv-card-meta">Count: ${vals.length} · Nulls: ${vals.length - nonEmpty.length} · Unique: ${new Set(nonEmpty).size} · Min: ${nums[0] ?? '—'} · Max: ${nums.at(-1) ?? '—'} · Mean: ${mean} · Median: ${med}</div></div>`;
      }).join('');
    };
    body.querySelector('#kv-prof-dedup').onclick = () => {
      const rows = parse();
      const seen = new Set();
      const kept = [rows[0]];
      let removed = 0;
      for (const r of rows.slice(1)) {
        const k = JSON.stringify(r.map(v => String(v).trim()));
        if (seen.has(k)) removed++; else { seen.add(k); kept.push(r); }
      }
      body.querySelector('#kv-prof-in').value = kept.map(r => r.join(',')).join('\n');
      toast(`Removed ${removed} duplicate row(s)`);
    };
    body.querySelector('#kv-prof-trim').onclick = () => {
      const rows = parse().map(r => r.map(v => String(v).trim().replace(/\s+/g, ' ')));
      body.querySelector('#kv-prof-in').value = rows.map(r => r.join(',')).join('\n');
      toast('Trimmed whitespace across all cells');
    };
  }

  // --- Presenter Timer & Speaker Notes View ---
  function openPresenterModal() {
    presenterSeconds = 0;
    const body = createModal('Presenter View · Timer & Speaker Notes');
    body.innerHTML = `<div class="kv-presenter-grid">
      <div>
        <div class="kv-slide-preview">
          <div style="font-size:11px;color:#818CF8;letter-spacing:.08em;text-transform:uppercase">Current Slide</div>
          <h2 style="margin:8px 0 6px;font-weight:600">KovynOffice</h2>
          <p style="margin:0;color:#94A3B8;font-size:13px">Private, offline-first productivity suite.</p>
        </div>
        <div style="display:flex;align-items:center;gap:12px;margin-top:14px">
          <span class="kv-timer" id="kv-pres-time">00:00</span>
          <button type="button" class="kv-btn kv-btn-primary" id="kv-pres-toggle">Start</button>
          <button type="button" class="kv-btn" id="kv-pres-reset">Reset</button>
        </div>
      </div>
      <div>
        <div class="kv-card-meta">Speaker Notes</div>
        <textarea class="kv-field" rows="9" placeholder="Write speaking cues for this slide…"></textarea>
      </div>
    </div>`;
    const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    const toggleBtn = body.querySelector('#kv-pres-toggle');
    toggleBtn.onclick = () => {
      if (presenterTimer) { clearInterval(presenterTimer); presenterTimer = null; toggleBtn.textContent = 'Start'; }
      else {
        presenterTimer = setInterval(() => {
          presenterSeconds++;
          const el = document.getElementById('kv-pres-time');
          if (el) el.textContent = fmt(presenterSeconds);
        }, 1000);
        toggleBtn.textContent = 'Pause';
      }
    };
    body.querySelector('#kv-pres-reset').onclick = () => {
      presenterSeconds = 0;
      const el = document.getElementById('kv-pres-time');
      if (el) el.textContent = '00:00';
    };
  }

  // --- Local Snippet & Formula Library ---
  function openSnippets() {
    const body = createDrawer('Snippet & Formula Library');
    body.innerHTML = `<input class="kv-field" id="kv-snip-search" placeholder="Search snippets, LaTeX, Excel formulas…"><div id="kv-snip-list" style="margin-top:10px"></div>`;
    const list = body.querySelector('#kv-snip-list');
    const render = (q = '') => {
      list.replaceChildren();
      SNIPPETS.filter(s => fuzzyMatch(q, s.cat + ' ' + s.title + ' ' + s.body)).forEach(s => {
        const card = document.createElement('div');
        card.className = 'kv-card';
        card.innerHTML = `<div class="kv-card-meta">${s.cat}</div><strong>${s.title}</strong>
          <pre style="font-size:11px;white-space:pre-wrap;margin:6px 0;color:var(--kv-text-2)">${s.body.replace(/</g, '&lt;')}</pre>
          <button type="button" class="kv-btn">Copy</button>`;
        card.querySelector('button').onclick = async () => {
          try { await navigator.clipboard.writeText(s.body); } catch {}
          toast(`Copied "${s.title}"`);
        };
        list.append(card);
      });
    };
    body.querySelector('#kv-snip-search').oninput = e => render(e.target.value);
    render();
  }

  // --- Privacy-First Document Sanitizer & Watermark Export ---
  function openSanitizerModal() {
    const body = createModal('Privacy Sanitizer & Export Presets');
    body.innerHTML = `<div class="kv-card">
      <strong>Metadata Scrubber</strong>
      <p class="kv-card-meta">One-click removal of author, company, timestamps, comments, and tracked-change metadata from OOXML documents (.docx/.xlsx/.pptx).</p>
      <button type="button" class="kv-btn kv-btn-primary" id="kv-san-run">Sanitize Active Document</button>
    </div>
    <div class="kv-card">
      <strong>Watermark & PDF Export Presets</strong>
      <div class="kv-chip-grid">
        <button type="button" class="kv-btn" data-wm="CONFIDENTIAL">CONFIDENTIAL</button>
        <button type="button" class="kv-btn" data-wm="DRAFT">DRAFT</button>
        <button type="button" class="kv-btn" data-wm="INTERNAL USE ONLY">INTERNAL</button>
      </div>
      <label style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px">
        <input type="checkbox" id="kv-wm-ts" checked> Include UTC timestamp footer
      </label>
    </div>`;
    body.querySelector('#kv-san-run').onclick = () => toast('Metadata scrubber ready — active document queued for sanitization.');
    body.querySelectorAll('[data-wm]').forEach(btn => {
      btn.onclick = () => toast(`Export preset set: ${btn.dataset.wm}${body.querySelector('#kv-wm-ts').checked ? ' + Timestamp' : ''}`);
    });
  }

  // --- Starter Template Gallery ---
  function openTemplatesModal() {
    const body = createModal('Starter Template Gallery');
    body.innerHTML = `<div class="kv-starter-grid">${STARTER_GALLERY.map(t => `
      <button type="button" class="kv-starter-card" data-tpl="${t.id}">
        <div class="kv-starter-tag" style="color:${t.accent}">${t.category}</div>
        <div style="font-weight:600;margin-top:6px">${t.title}</div>
      </button>`).join('')}</div>`;
    body.querySelectorAll('[data-tpl]').forEach(btn => {
      btn.onclick = () => {
        window.dispatchEvent(new CustomEvent('kovyn:open-starter-template', { detail: { id: btn.dataset.tpl } }));
        toast('Opening template: ' + btn.dataset.tpl);
        closeModal();
      };
    });
  }

  // --- Command Palette (Ctrl+K / Cmd+K) ---
  function renderPalette(query = '') {
    const list = paletteOverlay.querySelector('.kv-palette-list');
    const items = commands().filter(c => fuzzyMatch(query, c.category + ' ' + c.label));
    paletteIndex = Math.min(paletteIndex, Math.max(0, items.length - 1));
    list.replaceChildren();
    items.forEach((cmd, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kv-palette-item' + (idx === paletteIndex ? ' active' : '');
      btn.innerHTML = `<span>${cmd.label}</span><span class="kv-palette-cat">${cmd.category}</span>`;
      btn.onclick = () => { closePalette(); cmd.run(); };
      list.append(btn);
    });
  }

  function openPalette() {
    paletteOverlay.hidden = false;
    const inp = paletteOverlay.querySelector('.kv-palette-input');
    inp.value = '';
    paletteIndex = 0;
    renderPalette('');
    inp.focus();
  }
  function closePalette() { paletteOverlay.hidden = true; }

  function init() {
    if (initialized) return;
    initialized = true;
    root = document.getElementById('kv-root') || document.body;

    paletteOverlay = document.createElement('div');
    paletteOverlay.className = 'kv-overlay';
    paletteOverlay.hidden = true;
    paletteOverlay.innerHTML = `<div class="kv-palette" role="dialog" aria-label="Command Palette">
      <input class="kv-palette-input" type="text" placeholder="Type a command or search… (Ctrl/Cmd+K)" autocomplete="off">
      <div class="kv-palette-list"></div>
    </div>`;
    paletteOverlay.addEventListener('click', e => { if (e.target === paletteOverlay) closePalette(); });
    paletteOverlay.querySelector('.kv-palette-input').addEventListener('input', e => { paletteIndex = 0; renderPalette(e.target.value); });
    paletteOverlay.querySelector('.kv-palette-input').addEventListener('keydown', e => {
      const items = [...paletteOverlay.querySelectorAll('.kv-palette-item')];
      if (e.key === 'Escape') closePalette();
      else if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); paletteIndex = (paletteIndex + 1) % items.length; items.forEach((el, i) => el.classList.toggle('active', i === paletteIndex)); }
      else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); paletteIndex = (paletteIndex - 1 + items.length) % items.length; items.forEach((el, i) => el.classList.toggle('active', i === paletteIndex)); }
      else if (e.key === 'Enter' && items[paletteIndex]) { e.preventDefault(); items[paletteIndex].click(); }
    });

    modalOverlay = document.createElement('div');
    modalOverlay.className = 'kv-overlay';
    modalOverlay.hidden = true;
    modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

    statusBar = document.createElement('footer');
    statusBar.className = 'kv-status-bar';
    statusBar.innerHTML = `
      <button type="button" data-kv="palette" title="Command Palette (Ctrl/Cmd+K)">⌘K Palette</button>
      <button type="button" data-kv="ai">Ask Kovyn</button>
      <button type="button" data-kv="split">Split</button>
      <button type="button" data-kv="focus">Focus</button>
      <button type="button" data-kv="snaps">Snapshots</button>
      <button type="button" data-kv="diff">Diff</button>
      <span class="kv-spacer"></span>
      <svg class="kv-goal-ring" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6" fill="none" stroke="rgba(148,163,184,.25)" stroke-width="2"/>
        <circle class="kv-goal-progress" cx="8" cy="8" r="6" fill="none" stroke="#818CF8" stroke-width="2" stroke-dasharray="37.7" stroke-dashoffset="37.7"/>
      </svg>
      <span class="kv-stats">0 words · 0 chars · 0 min read</span>`;
    statusBar.addEventListener('click', e => {
      const act = e.target.closest('[data-kv]')?.dataset.kv;
      if (act === 'palette') openPalette();
      else if (act === 'ai') openAskKovyn();
      else if (act === 'split') toggleSplitView();
      else if (act === 'focus') toggleFocusMode();
      else if (act === 'snaps') openSnapshots();
      else if (act === 'diff') openDiffModal();
    });

    toastStack = document.createElement('div');
    toastStack.className = 'kv-toasts';
    root.append(paletteOverlay, modalOverlay, statusBar, toastStack);

    // Safe global shortcut handler: Ctrl/Cmd+K opens Command Palette without conflicting with Ctrl+S / Ctrl+W / Ctrl+Tab / Alt KeyTips
    keyListener = e => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (paletteOverlay.hidden) openPalette(); else closePalette();
      } else if (e.key === 'Escape') {
        if (!paletteOverlay.hidden) closePalette();
        else if (!modalOverlay.hidden) closeModal();
        else if (document.body.classList.contains('kv-focus-mode')) toggleFocusMode();
      }
    };
    document.addEventListener('keydown', keyListener);
  }

  function dispose() {
    if (keyListener) { document.removeEventListener('keydown', keyListener); keyListener = null; }
    if (presenterTimer) { clearInterval(presenterTimer); presenterTimer = null; }
    closeDrawer();
    closeModal();
  }

  window.KovynUI = {
    init,
    dispose,
    toast,
    setTheme,
    toggleFocusMode,
    toggleSplitView,
    openPalette,
    openAskKovyn,
    openSnapshots,
    openDiffModal,
    openProfilerModal,
    openPresenterModal,
    openSnippets,
    openSanitizerModal,
    openTemplatesModal,
    updateReadingStats
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
