// SPDX-License-Identifier: AGPL-3.0-only
// KovynOffice Built-in Standalone Office Suite: Writer (Word), Sheets (Excel), Slides (PowerPoint)
// Provides classic Office ribbon controls + modern productivity features with zero external dependencies.
(() => {
  'use strict';
  window.KovynStandalone = true;

  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function downloadFile(name, content, mime = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    window.KovynUI?.toast(`Exported ${name}`);
  }

  function detectApp(title) {
    const t = String(title || '').toLowerCase();
    if (/\.(xlsx|xls|ods|csv|tsv|json|xlsm|xltx)$/.test(t)) return 'sheets';
    if (/\.(pptx|ppt|odp|ppsx|potx)$/.test(t)) return 'slides';
    return 'writer';
  }

  function makeTopBar(title, appName, pillColor, extraRight = []) {
    const bar = document.createElement('div');
    bar.className = 'kv-suite-top';
    const home = document.createElement('button');
    home.type = 'button'; home.className = 'kv-suite-brand';
    home.innerHTML = '← Home';
    home.onclick = () => window.dispatchEvent(new CustomEvent('kovyn:return-home'));
    const pill = document.createElement('span');
    pill.className = 'kv-app-pill'; pill.style.background = pillColor; pill.textContent = appName;
    const inp = document.createElement('input');
    inp.className = 'kv-doc-title'; inp.value = title || 'Untitled';
    const spacer = document.createElement('span'); spacer.style.flex = '1';
    bar.append(home, pill, inp, spacer, ...extraRight);
    return { bar, titleInput: inp };
  }

  function rbtn(label, title, fn, cls = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'kv-rbtn' + (cls ? ' ' + cls : '');
    b.innerHTML = label; b.title = title || '';
    b.onclick = fn;
    return b;
  }

  function sep() {
    const s = document.createElement('span'); s.className = 'kv-rsep'; return s;
  }

  function markdownToHtml(md) {
    const lines = String(md || '').split(/\r?\n/);
    return lines.map(l => {
      if (l.startsWith('### ')) return `<h3>${esc(l.slice(4))}</h3>`;
      if (l.startsWith('## ')) return `<h2>${esc(l.slice(3))}</h2>`;
      if (l.startsWith('# ')) return `<h1>${esc(l.slice(2))}</h1>`;
      if (l.startsWith('- ')) return `<li>${esc(l.slice(2))}</li>`;
      if (l.trim() === '---') return '<hr>';
      if (!l.trim()) return '<p><br></p>';
      return `<p>${esc(l).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>')}</p>`;
    }).join('');
  }

  // ===================== KOVYN WRITER (Word) =====================
  function mountWriter(host, title) {
    const suite = document.createElement('div');
    suite.className = 'kv-suite';

    const quickExport = rbtn('Export PDF', 'Print or Save as PDF', () => window.print(), 'primary');
    const aiBtn = rbtn('✨ Ask Kovyn', 'Local-First AI Assistant', () => window.KovynUI?.openAskKovyn());
    const { bar: topBar, titleInput } = makeTopBar(title, 'Writer', '#4F46E5', [aiBtn, quickExport]);

    const tabsBar = document.createElement('div');
    tabsBar.className = 'kv-ribbon-tabs';
    const ribbonBar = document.createElement('div');
    ribbonBar.className = 'kv-ribbon-bar';

    const findBar = document.createElement('div');
    findBar.className = 'kv-findbar'; findBar.hidden = true;
    findBar.innerHTML = `<input id="kv-find-q" placeholder="Find…"><input id="kv-find-r" placeholder="Replace with…">
      <button type="button" class="kv-rbtn" data-f="next">Find</button>
      <button type="button" class="kv-rbtn" data-f="all">Replace All</button>
      <button type="button" class="kv-rbtn" data-f="close">✕</button>`;

    const desk = document.createElement('div');
    desk.className = 'kv-writer-desk';
    const pageWrap = document.createElement('div');
    pageWrap.className = 'kv-page-wrap';
    const paper = document.createElement('article');
    paper.className = 'kv-paper';
    paper.contentEditable = 'true';
    paper.spellcheck = true;
    paper.innerHTML = '<p><br></p>';
    let watermarkText = '';
    let zoom = 100;

    pageWrap.append(paper);
    desk.append(pageWrap);

    const exec = (cmd, val = null) => { paper.focus(); document.execCommand(cmd, false, val); syncStats(); };
    const syncStats = () => window.KovynUI?.updateReadingStats(paper.innerText || '');
    paper.addEventListener('input', syncStats);

    const setWatermark = txt => {
      watermarkText = txt;
      paper.querySelector('.kv-paper-watermark')?.remove();
      if (txt) {
        const w = document.createElement('div');
        w.className = 'kv-paper-watermark'; w.contentEditable = 'false'; w.textContent = txt;
        paper.prepend(w);
      }
    };

    const tabs = {
      Home: () => {
        const font = document.createElement('select'); font.className = 'kv-rsel'; font.title = 'Font family';
        ['Inter', 'Segoe UI', 'Arial', 'Calibri', 'Georgia', 'Times New Roman', 'Verdana', 'JetBrains Mono'].forEach(f => {
          const o = document.createElement('option'); o.value = f; o.textContent = f; font.append(o);
        });
        font.onchange = () => exec('fontName', font.value);

        const size = document.createElement('select'); size.className = 'kv-rsel'; size.title = 'Font size';
        [['1', '10'], ['2', '12'], ['3', '15'], ['4', '18'], ['5', '24'], ['6', '32'], ['7', '44']].forEach(([v, lbl]) => {
          const o = document.createElement('option'); o.value = v; o.textContent = lbl + ' pt'; if (v === '3') o.selected = true; size.append(o);
        });
        size.onchange = () => exec('fontSize', size.value);

        const style = document.createElement('select'); style.className = 'kv-rsel'; style.title = 'Text style';
        [['p', 'Normal'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['blockquote', 'Quote'], ['pre', 'Code']].forEach(([v, lbl]) => {
          const o = document.createElement('option'); o.value = v; o.textContent = lbl; style.append(o);
        });
        style.onchange = () => exec('formatBlock', style.value);

        const fg = document.createElement('input'); fg.type = 'color'; fg.value = '#0F172A'; fg.className = 'kv-rcolor'; fg.title = 'Text color';
        fg.oninput = () => exec('foreColor', fg.value);
        const bg = document.createElement('input'); bg.type = 'color'; bg.value = '#FEF08A'; bg.className = 'kv-rcolor'; bg.title = 'Highlight color';
        bg.oninput = () => exec('hiliteColor', bg.value);

        ribbonBar.append(
          rbtn('↶', 'Undo (Ctrl+Z)', () => exec('undo')),
          rbtn('↷', 'Redo (Ctrl+Y)', () => exec('redo')),
          sep(),
          style, font, size,
          sep(),
          rbtn('<b>B</b>', 'Bold (Ctrl+B)', () => exec('bold')),
          rbtn('<i>I</i>', 'Italic (Ctrl+I)', () => exec('italic')),
          rbtn('<u>U</u>', 'Underline (Ctrl+U)', () => exec('underline')),
          rbtn('<s>S</s>', 'Strikethrough', () => exec('strikeThrough')),
          rbtn('X₂', 'Subscript', () => exec('subscript')),
          rbtn('X²', 'Superscript', () => exec('superscript')),
          fg, bg,
          rbtn('✕', 'Clear formatting', () => exec('removeFormat')),
          sep(),
          rbtn('≡←', 'Align left', () => exec('justifyLeft')),
          rbtn('≡', 'Center', () => exec('justifyCenter')),
          rbtn('→≡', 'Align right', () => exec('justifyRight')),
          rbtn('≣', 'Justify', () => exec('justifyFull')),
          sep(),
          rbtn('• List', 'Bullet list', () => exec('insertUnorderedList')),
          rbtn('1. List', 'Numbered list', () => exec('insertOrderedList')),
          rbtn('⇥', 'Indent', () => exec('indent')),
          rbtn('⇤', 'Outdent', () => exec('outdent'))
        );
      },
      Insert: () => {
        ribbonBar.append(
          rbtn('⊞ Table', 'Insert Table', () => {
            const r = Number(prompt('Rows:', '3')) || 3;
            const c = Number(prompt('Columns:', '3')) || 3;
            let html = '<table><thead><tr>' + Array.from({ length: c }, (_, i) => `<th>Header ${i + 1}</th>`).join('') + '</tr></thead><tbody>';
            for (let ri = 0; ri < Math.max(1, r - 1); ri++) html += '<tr>' + Array.from({ length: c }, () => '<td>&nbsp;</td>').join('') + '</tr>';
            html += '</tbody></table><p><br></p>';
            exec('insertHTML', html);
          }),
          rbtn('🖼 Image', 'Insert local image', () => {
            const picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'image/*';
            picker.onchange = () => {
              const f = picker.files?.[0]; if (!f) return;
              const rd = new FileReader();
              rd.onload = () => exec('insertHTML', `<img src="${rd.result}" alt="${esc(f.name)}" style="max-width:100%;border-radius:6px;margin:8px 0">`);
              rd.readAsDataURL(f);
            };
            picker.click();
          }),
          rbtn('🔗 Link', 'Insert hyperlink', () => {
            const url = prompt('Enter URL (https://...):', 'https://');
            if (url) exec('createLink', url);
          }),
          sep(),
          rbtn('― Line', 'Horizontal rule', () => exec('insertHorizontalRule')),
          rbtn('📅 Date', 'Insert today date', () => exec('insertText', new Date().toLocaleDateString(undefined, { dateStyle: 'long' }))),
          rbtn('☑ Task', 'Insert checklist item', () => exec('insertHTML', '<p><input type="checkbox"> Task item</p>')),
          rbtn('❝ Callout', 'Insert callout box', () => exec('insertHTML', '<blockquote><strong>Note:</strong> Key highlight here.</blockquote>')),
          rbtn('{ } Code', 'Insert code block', () => exec('insertHTML', '<pre>// Code snippet\n</pre><p><br></p>')),
          rbtn('∑ Eq', 'Insert equation', () => exec('insertHTML', '<p style="text-align:center;font-family:Georgia,serif;font-style:italic">E = mc²</p>')),
          sep(),
          ...['©', '®', '™', '€', '£', '±', '×', '÷', '≤', '≥', '→', 'π', '∑', '√'].map(sym => rbtn(sym, 'Insert ' + sym, () => exec('insertText', sym)))
        );
      },
      Layout: () => {
        const sizeSel = document.createElement('select'); sizeSel.className = 'kv-rsel';
        [['', 'A4'], ['size-letter', 'Letter'], ['size-legal', 'Legal']].forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; sizeSel.append(o); });
        sizeSel.onchange = () => { paper.classList.remove('size-letter', 'size-legal'); if (sizeSel.value) paper.classList.add(sizeSel.value); };
        const margSel = document.createElement('select'); margSel.className = 'kv-rsel';
        [['', 'Normal Margins'], ['margins-narrow', 'Narrow'], ['margins-wide', 'Wide']].forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; margSel.append(o); });
        margSel.onchange = () => { paper.classList.remove('margins-narrow', 'margins-wide'); if (margSel.value) paper.classList.add(margSel.value); };
        const wmSel = document.createElement('select'); wmSel.className = 'kv-rsel';
        [['', 'No Watermark'], ['DRAFT', 'DRAFT'], ['CONFIDENTIAL', 'CONFIDENTIAL'], ['INTERNAL', 'INTERNAL']].forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; wmSel.append(o); });
        wmSel.onchange = () => setWatermark(wmSel.value);
        ribbonBar.append(
          sizeSel, margSel,
          rbtn('↻ Landscape', 'Toggle Orientation', () => paper.classList.toggle('orient-landscape')),
          rbtn('◫ 2 Columns', 'Toggle 2 columns', () => paper.classList.toggle('cols-2')),
          sep(),
          wmSel
        );
      },
      Review: () => {
        ribbonBar.append(
          rbtn('🔍 Find & Replace', 'Find & Replace', () => { findBar.hidden = !findBar.hidden; if (!findBar.hidden) findBar.querySelector('#kv-find-q').focus(); }),
          rbtn('✓ Spellcheck', 'Toggle Spellcheck', () => { paper.spellcheck = !paper.spellcheck; window.KovynUI?.toast('Spellcheck ' + (paper.spellcheck ? 'ON' : 'OFF')); }),
          sep(),
          rbtn('◧ Diff Compare', 'Compare document versions', () => window.KovynUI?.openDiffModal()),
          rbtn('⏱ Snapshots', 'Version Snapshots', () => window.KovynUI?.openSnapshots()),
          rbtn('🛡 Sanitize', 'Document Sanitizer', () => window.KovynUI?.openSanitizerModal()),
          rbtn('✨ Ask Kovyn', 'Local-First AI', () => window.KovynUI?.openAskKovyn())
        );
      },
      View: () => {
        const setZoom = z => { zoom = Math.max(50, Math.min(200, z)); pageWrap.style.transform = `scale(${zoom / 100})`; window.KovynUI?.toast(`Zoom: ${zoom}%`); };
        ribbonBar.append(
          rbtn('−', 'Zoom Out', () => setZoom(zoom - 15)),
          rbtn('100%', 'Reset Zoom', () => setZoom(100)),
          rbtn('+', 'Zoom In', () => setZoom(zoom + 15)),
          sep(),
          rbtn('Focus Mode', 'Distraction-free writing', () => window.KovynUI?.toggleFocusMode()),
          rbtn('Split View', 'Side-by-side reference pane', () => window.KovynUI?.toggleSplitView()),
          sep(),
          rbtn('Light', 'Light theme', () => window.KovynUI?.setTheme('light')),
          rbtn('Dark', 'Dark theme', () => window.KovynUI?.setTheme('dark')),
          rbtn('Midnight', 'Midnight theme', () => window.KovynUI?.setTheme('midnight'))
        );
      },
      Export: () => {
        const baseName = () => (titleInput.value || 'document').replace(/\.[^.]+$/, '');
        ribbonBar.append(
          rbtn('Save .HTML', 'Export styled HTML', () => downloadFile(baseName() + '.html', `<!doctype html><html><head><meta charset="utf-8"><title>${esc(baseName())}</title><style>body{font-family:Inter,system-ui,sans-serif;max-width:780px;margin:40px auto;padding:0 24px;line-height:1.65;color:#0F172A}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:7px 10px}</style></head><body>${watermarkText ? `<p style="color:#4F46E5;font-weight:700">[${esc(watermarkText)}]</p>` : ''}${paper.innerHTML}</body></html>`, 'text/html')),
          rbtn('Save .DOC', 'Export Word-compatible .doc', () => downloadFile(baseName() + '.doc', `<html><head><meta charset="utf-8"></head><body>${paper.innerHTML}</body></html>`, 'application/msword')),
          rbtn('Save .TXT', 'Export plain text', () => downloadFile(baseName() + '.txt', paper.innerText || '')),
          rbtn('Save .MD', 'Export Markdown', () => downloadFile(baseName() + '.md', paper.innerText || '', 'text/markdown')),
          rbtn('Save .RTF', 'Export RTF', () => downloadFile(baseName() + '.rtf', `{\\rtf1\\ansi\\deff0 ${String(paper.innerText || '').replace(/[\\{}]/g, '\\$&').replace(/\n/g, '\\par\n')}}`, 'application/rtf')),
          rbtn('Save .TEX', 'Export LaTeX', () => downloadFile(baseName() + '.tex', `\\documentclass{article}\n\\begin{document}\n${paper.innerText || ''}\n\\end{document}\n`, 'application/x-tex')),
          sep(),
          rbtn('Print / PDF', 'Print or Save as PDF', () => window.print(), 'primary')
        );
      }
    };

    const selectTab = name => {
      tabsBar.querySelectorAll('.kv-rtab').forEach(b => b.classList.toggle('active', b.textContent === name));
      ribbonBar.replaceChildren();
      tabs[name]();
    };
    Object.keys(tabs).forEach(name => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'kv-rtab'; b.textContent = name;
      b.onclick = () => selectTab(name);
      tabsBar.append(b);
    });
    selectTab('Home');

    findBar.addEventListener('click', e => {
      const f = e.target.dataset.f;
      if (f === 'close') findBar.hidden = true;
      else if (f === 'next') { const q = findBar.querySelector('#kv-find-q').value; if (q) window.find(q); }
      else if (f === 'all') {
        const q = findBar.querySelector('#kv-find-q').value;
        const r = findBar.querySelector('#kv-find-r').value;
        if (q) { paper.innerHTML = paper.innerHTML.split(q).join(esc(r)); syncStats(); window.KovynUI?.toast('Replaced occurrences'); }
      }
    });

    suite.append(topBar, tabsBar, ribbonBar, findBar, desk);
    host.append(suite);

    const bridge = {
      get value() { return paper.innerText; },
      set value(v) {
        const raw = String(v ?? '');
        paper.innerHTML = /<[a-z][\s\S]*>/i.test(raw) ? raw : markdownToHtml(raw);
        syncStats();
      }
    };
    return { suite, bridge };
  }

  // ===================== KOVYN SHEETS (Excel) =====================
  function mountSheets(host, title) {
    const suite = document.createElement('div');
    suite.className = 'kv-suite';
    let rows = 30, cols = 14;
    const data = new Map(); // "r,c" -> raw string
    let selR = 0, selC = 0;

    const colName = c => String.fromCharCode(65 + c);
    const key = (r, c) => `${r},${c}`;

    const parseRef = ref => {
      const m = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
      if (!m) return null;
      return { c: m[1].toUpperCase().charCodeAt(0) - 65, r: Number(m[2]) - 1 };
    };

    const getRange = rangeStr => {
      const [a, b] = rangeStr.split(':').map(parseRef);
      if (!a || !b) return [];
      const vals = [];
      for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) {
        for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) {
          const n = Number(evalCell(r, c, new Set()));
          if (Number.isFinite(n)) vals.push(n);
        }
      }
      return vals;
    };

    const evalCell = (r, c, seen = new Set()) => {
      const k = key(r, c);
      if (seen.has(k)) return '#CYCLE!';
      const raw = String(data.get(k) ?? '');
      if (!raw.startsWith('=')) return raw;
      seen.add(k);
      const expr = raw.slice(1).trim();
      const fnMatch = /^(SUM|AVG|AVERAGE|MIN|MAX|COUNT|COUNTA|MEDIAN)\(([^)]+)\)$/i.exec(expr);
      if (fnMatch) {
        const fn = fnMatch[1].toUpperCase();
        const nums = fnMatch[2].split(',').flatMap(part => part.includes(':') ? getRange(part) : [Number(evalCell((parseRef(part) || { r: -1 }).r, (parseRef(part) || { c: -1 }).c, new Set(seen)))].filter(Number.isFinite));
        if (!nums.length) return 0;
        if (fn === 'SUM') return nums.reduce((a, b) => a + b, 0);
        if (fn === 'AVG' || fn === 'AVERAGE') return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4));
        if (fn === 'MIN') return Math.min(...nums);
        if (fn === 'MAX') return Math.max(...nums);
        if (fn === 'COUNT' || fn === 'COUNTA') return nums.length;
        if (fn === 'MEDIAN') { const s = [...nums].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
      }
      try {
        const replaced = expr.replace(/\b([A-Z]\d+)\b/gi, tok => {
          const ref = parseRef(tok);
          const v = ref ? evalCell(ref.r, ref.c, new Set(seen)) : 0;
          return Number.isFinite(Number(v)) ? String(Number(v)) : '0';
        });
        if (/^[0-9+\-*/().\s]+$/.test(replaced)) return Function(`"use strict"; return (${replaced})`)();
      } catch { return '#ERR!'; }
      return raw;
    };

    const { bar: topBar, titleInput } = makeTopBar(title, 'Sheets', '#059669', [
      rbtn('📊 Profiler', 'Column Data Profiler', () => window.KovynUI?.openProfilerModal()),
      rbtn('Export .CSV', 'Download CSV', () => {
        const out = [];
        for (let r = 0; r < rows; r++) {
          const row = [];
          for (let c = 0; c < cols; c++) row.push(evalCell(r, c));
          if (row.some(v => String(v) !== '')) out.push(row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
        }
        downloadFile((titleInput.value || 'sheet').replace(/\.[^.]+$/, '') + '.csv', out.join('\n'), 'text/csv');
      }, 'primary')
    ]);

    const rbar = document.createElement('div'); rbar.className = 'kv-ribbon-bar';
    const fxBar = document.createElement('div'); fxBar.className = 'kv-fx-bar';
    const cellRef = document.createElement('span'); cellRef.className = 'kv-cell-ref'; cellRef.textContent = 'A1';
    const fxLbl = document.createElement('span'); fxLbl.className = 'kv-fx-label'; fxLbl.textContent = 'fx';
    const fxInput = document.createElement('input'); fxInput.className = 'kv-fx-input'; fxInput.placeholder = 'Enter value or formula (e.g. =SUM(A1:A10), =AVERAGE(B2:B5), =A1*B1)';
    fxBar.append(cellRef, fxLbl, fxInput);

    const scroll = document.createElement('div'); scroll.className = 'kv-sheet-scroll';
    const table = document.createElement('table'); table.className = 'kv-grid';
    const chartPane = document.createElement('div'); chartPane.className = 'kv-sheet-chart'; chartPane.hidden = true;

    const selectCell = (r, c) => {
      selR = Math.max(0, Math.min(rows - 1, r));
      selC = Math.max(0, Math.min(cols - 1, c));
      cellRef.textContent = `${colName(selC)}${selR + 1}`;
      fxInput.value = data.get(key(selR, selC)) ?? '';
      table.querySelectorAll('td.selected').forEach(el => el.classList.remove('selected'));
      table.querySelector(`td[data-r="${selR}"][data-c="${selC}"]`)?.classList.add('selected');
    };

    const renderGrid = () => {
      table.replaceChildren();
      const thead = document.createElement('thead');
      const htr = document.createElement('tr');
      const corner = document.createElement('th'); corner.className = 'corner'; htr.append(corner);
      for (let c = 0; c < cols; c++) { const th = document.createElement('th'); th.textContent = colName(c); htr.append(th); }
      thead.append(htr); table.append(thead);
      const tbody = document.createElement('tbody');
      for (let r = 0; r < rows; r++) {
        const tr = document.createElement('tr');
        const rh = document.createElement('th'); rh.className = 'rhead'; rh.textContent = String(r + 1); tr.append(rh);
        for (let c = 0; c < cols; c++) {
          const td = document.createElement('td');
          td.dataset.r = r; td.dataset.c = c;
          td.textContent = String(evalCell(r, c));
          td.onclick = () => selectCell(r, c);
          td.ondblclick = () => { selectCell(r, c); fxInput.focus(); };
          tr.append(td);
        }
        tbody.append(tr);
      }
      table.append(tbody);
      selectCell(selR, selC);
    };

    fxInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { data.set(key(selR, selC), fxInput.value); renderGrid(); selectCell(selR + 1, selC); }
    });
    fxInput.addEventListener('change', () => { data.set(key(selR, selC), fxInput.value); renderGrid(); });

    const renderChart = (type = 'bar') => {
      const labels = [], values = [];
      for (let r = 1; r < rows; r++) {
        const lbl = String(evalCell(r, 0)).trim();
        const val = Number(evalCell(r, 1));
        if (lbl && Number.isFinite(val)) { labels.push(lbl); values.push(val); }
      }
      if (!values.length) { window.KovynUI?.toast('Add labels in column A and numbers in column B first.'); return; }
      const max = Math.max(1, ...values);
      const bars = values.map((v, i) => {
        const h = (v / max) * 120;
        const x = 48 + i * 64;
        return `<rect x="${x}" y="${150 - h}" width="38" height="${h}" rx="4" fill="#059669"/><text x="${x + 19}" y="168" text-anchor="middle" font-size="11" fill="#475569">${esc(labels[i].slice(0, 8))}</text><text x="${x + 19}" y="${144 - h}" text-anchor="middle" font-size="10" fill="#0F172A">${v}</text>`;
      }).join('');
      chartPane.hidden = false;
      chartPane.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><strong style="font-size:12px">Chart (${type})</strong><button type="button" class="kv-rbtn" id="kv-ch-close">✕</button></div><svg width="100%" height="185" viewBox="0 0 ${Math.max(420, 80 + values.length * 64)} 185">${bars}</svg>`;
      chartPane.querySelector('#kv-ch-close').onclick = () => { chartPane.hidden = true; };
    };

    rbar.append(
      rbtn('Σ SUM', 'Insert =SUM() formula', () => { fxInput.value = `=SUM(${colName(selC)}1:${colName(selC)}${Math.max(1, selR)})`; fxInput.focus(); }),
      rbtn('AVG', 'Insert =AVERAGE()', () => { fxInput.value = `=AVERAGE(${colName(selC)}1:${colName(selC)}${Math.max(1, selR)})`; fxInput.focus(); }),
      rbtn('MIN', 'Insert =MIN()', () => { fxInput.value = `=MIN(${colName(selC)}1:${colName(selC)}${Math.max(1, selR)})`; fxInput.focus(); }),
      rbtn('MAX', 'Insert =MAX()', () => { fxInput.value = `=MAX(${colName(selC)}1:${colName(selC)}${Math.max(1, selR)})`; fxInput.focus(); }),
      sep(),
      rbtn('+ Row', 'Add row', () => { rows += 5; renderGrid(); }),
      rbtn('+ Col', 'Add column', () => { if (cols < 26) { cols += 1; renderGrid(); } }),
      rbtn('↑↓ Sort', 'Sort current column A-Z', () => {
        const list = [];
        for (let r = 1; r < rows; r++) list.push(Array.from({ length: cols }, (_, c) => data.get(key(r, c)) ?? ''));
        list.sort((a, b) => String(a[selC] || 'zzz').localeCompare(String(b[selC] || 'zzz'), undefined, { numeric: true }));
        list.forEach((rowArr, i) => rowArr.forEach((v, c) => data.set(key(i + 1, c), v)));
        renderGrid();
      }),
      sep(),
      rbtn('📊 Chart', 'Render column A/B chart', () => renderChart('bar')),
      rbtn('Export .TSV', 'Download TSV', () => {
        const out = [];
        for (let r = 0; r < rows; r++) {
          const row = Array.from({ length: cols }, (_, c) => evalCell(r, c));
          if (row.some(v => String(v) !== '')) out.push(row.join('\t'));
        }
        downloadFile((titleInput.value || 'sheet').replace(/\.[^.]+$/, '') + '.tsv', out.join('\n'), 'text/tab-separated-values');
      }),
      rbtn('Export .JSON', 'Download JSON array', () => {
        const headers = Array.from({ length: cols }, (_, c) => String(evalCell(0, c) || '').trim()).filter(Boolean);
        const arr = [];
        for (let r = 1; r < rows; r++) {
          const first = String(evalCell(r, 0)).trim(); if (!first) continue;
          const obj = {}; headers.forEach((h, i) => { obj[h] = evalCell(r, i); }); arr.push(obj);
        }
        downloadFile((titleInput.value || 'sheet').replace(/\.[^.]+$/, '') + '.json', JSON.stringify(arr, null, 2), 'application/json');
      })
    );

    scroll.append(table);
    suite.append(topBar, rbar, fxBar, scroll, chartPane);
    host.append(suite);
    renderGrid();

    const loadCsv = text => {
      data.clear();
      const lines = String(text || '').trim().split(/\r?\n/);
      if (lines.length && lines[0].trim().startsWith('[')) {
        try {
          const arr = JSON.parse(text);
          if (Array.isArray(arr) && arr.length) {
            const headers = Object.keys(arr[0]);
            headers.forEach((h, c) => data.set(key(0, c), h));
            arr.forEach((obj, r) => headers.forEach((h, c) => data.set(key(r + 1, c), String(obj[h] ?? ''))));
            rows = Math.max(rows, arr.length + 10); cols = Math.max(cols, headers.length);
            renderGrid(); return;
          }
        } catch {}
      }
      lines.forEach((line, r) => {
        const delim = line.includes('\t') ? '\t' : ',';
        line.split(delim).forEach((cell, c) => data.set(key(r, c), cell.replace(/^"|"$/g, '')));
      });
      rows = Math.max(rows, lines.length + 10);
      renderGrid();
    };
    return { suite, bridge: { get value() { return ''; }, set value(v) { loadCsv(v); } } };
  }

  // ===================== KOVYN SLIDES (PowerPoint) =====================
  function mountSlides(host, title) {
    const suite = document.createElement('div');
    suite.className = 'kv-suite';
    const THEMES = {
      obsidian: { name: 'Obsidian Indigo', bg: '#090D16', fg: '#F8FAFC', accent: '#818CF8' },
      paper: { name: 'Swiss Paper', bg: '#FFFFFF', fg: '#0F172A', accent: '#4F46E5' },
      emerald: { name: 'Deep Emerald', bg: '#064E3B', fg: '#ECFDF5', accent: '#34D399' },
      amber: { name: 'Warm Slate', bg: '#1C1917', fg: '#FEF3C7', accent: '#F59E0B' }
    };
    let themeKey = 'obsidian';
    const slides = [
      { title: 'KovynOffice Presentation', sub: 'Created by Praneeth Reddy', body: '• Click any text to edit live\n• Add slides from the left strip\n• Press Present (F5) for fullscreen slideshow', notes: 'Opening talking points.' }
    ];
    let idx = 0;

    const { bar: topBar, titleInput } = makeTopBar(title, 'Slides', '#D97706', [
      rbtn('⏱ Presenter', 'Presenter Timer & Notes', () => window.KovynUI?.openPresenterModal()),
      rbtn('▶ Present (F5)', 'Start Fullscreen Slideshow', () => startShow(), 'primary')
    ]);
    const rbar = document.createElement('div'); rbar.className = 'kv-ribbon-bar';
    const body = document.createElement('div'); body.className = 'kv-slides-body';
    const strip = document.createElement('aside'); strip.className = 'kv-slides-strip';
    const main = document.createElement('div'); main.className = 'kv-slides-main';
    const stage = document.createElement('div'); stage.className = 'kv-slides-stage';
    const notesBox = document.createElement('div'); notesBox.className = 'kv-slides-notes';
    const notesLbl = document.createElement('span'); notesLbl.style.cssText = 'font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--kv-text-3)'; notesLbl.textContent = 'Speaker Notes';
    const notesArea = document.createElement('textarea');
    notesArea.oninput = () => { slides[idx].notes = notesArea.value; };
    notesBox.append(notesLbl, notesArea);

    const renderSlide = () => {
      const th = THEMES[themeKey];
      const s = slides[idx];
      strip.replaceChildren();
      slides.forEach((sl, i) => {
        const t = document.createElement('div');
        t.className = 'kv-sthumb' + (i === idx ? ' active' : '');
        t.style.background = th.bg; t.style.color = th.fg;
        t.innerHTML = `<div style="font-size:9px;color:${th.accent};font-weight:700">SLIDE ${i + 1}</div><div style="font-weight:600;margin-top:3px">${esc(sl.title.slice(0, 26))}</div>`;
        t.onclick = () => { idx = i; renderSlide(); };
        strip.append(t);
      });

      const canvas = document.createElement('div');
      canvas.className = 'kv-slide-canvas';
      canvas.style.background = th.bg; canvas.style.color = th.fg;
      const accentBar = document.createElement('div');
      accentBar.style.cssText = `position:absolute;top:0;left:0;bottom:0;width:8px;background:${th.accent};border-radius:12px 0 0 12px`;
      const tIn = document.createElement('input'); tIn.className = 'kv-slide-title'; tIn.value = s.title;
      tIn.oninput = () => { s.title = tIn.value; };
      const sIn = document.createElement('input'); sIn.className = 'kv-slide-sub'; sIn.value = s.sub; sIn.style.color = th.accent;
      sIn.oninput = () => { s.sub = sIn.value; };
      const bIn = document.createElement('textarea'); bIn.className = 'kv-slide-body'; bIn.value = s.body;
      bIn.oninput = () => { s.body = bIn.value; };
      canvas.append(accentBar, tIn, sIn, bIn);
      stage.replaceChildren(canvas);
      notesArea.value = s.notes || '';
    };

    const startShow = () => {
      let showIdx = idx;
      const ov = document.createElement('div'); ov.className = 'kv-slideshow';
      const draw = () => {
        const th = THEMES[themeKey], s = slides[showIdx];
        ov.innerHTML = `<div class="kv-slide-canvas" style="background:${th.bg};color:${th.fg}">
          <div style="position:absolute;top:0;left:0;bottom:0;width:10px;background:${th.accent};border-radius:12px 0 0 12px"></div>
          <div style="font-size:42px;font-weight:700">${esc(s.title)}</div>
          <div style="font-size:22px;color:${th.accent}">${esc(s.sub)}</div>
          <div style="font-size:22px;line-height:1.7;white-space:pre-wrap;margin-top:12px">${esc(s.body)}</div>
          <div style="position:absolute;bottom:18px;right:24px;font-size:12px;opacity:.5">${showIdx + 1} / ${slides.length} · ← → navigate · Esc exit</div>
        </div>`;
      };
      const onKey = e => {
        if (e.key === 'Escape') { document.removeEventListener('keydown', onKey); ov.remove(); }
        else if (e.key === 'ArrowRight' || e.key === ' ') { showIdx = Math.min(slides.length - 1, showIdx + 1); draw(); }
        else if (e.key === 'ArrowLeft') { showIdx = Math.max(0, showIdx - 1); draw(); }
      };
      document.addEventListener('keydown', onKey);
      ov.onclick = () => { showIdx = (showIdx + 1) % slides.length; draw(); };
      draw(); document.body.append(ov);
    };

    const themeSel = document.createElement('select'); themeSel.className = 'kv-rsel';
    Object.entries(THEMES).forEach(([k, v]) => { const o = document.createElement('option'); o.value = k; o.textContent = 'Theme: ' + v.name; themeSel.append(o); });
    themeSel.onchange = () => { themeKey = themeSel.value; renderSlide(); };

    rbar.append(
      rbtn('+ New Slide', 'Add slide', () => { slides.push({ title: 'New Slide', sub: 'Subtitle', body: '• Point 1\n• Point 2\n• Point 3', notes: '' }); idx = slides.length - 1; renderSlide(); }),
      rbtn('⧉ Duplicate', 'Duplicate slide', () => { slides.splice(idx + 1, 0, { ...slides[idx] }); idx++; renderSlide(); }),
      rbtn('↑', 'Move Up', () => { if (idx > 0) { [slides[idx - 1], slides[idx]] = [slides[idx], slides[idx - 1]]; idx--; renderSlide(); } }),
      rbtn('↓', 'Move Down', () => { if (idx < slides.length - 1) { [slides[idx + 1], slides[idx]] = [slides[idx], slides[idx + 1]]; idx++; renderSlide(); } }),
      rbtn('🗑 Delete', 'Delete slide', () => { if (slides.length > 1) { slides.splice(idx, 1); idx = Math.max(0, idx - 1); renderSlide(); } }),
      sep(),
      themeSel,
      sep(),
      rbtn('Export Handout', 'Download printable HTML handout', () => {
        const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(titleInput.value)}</title><style>body{font-family:Inter,system-ui,sans-serif;padding:24px;background:#F8FAFC}.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.card{background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:18px}.line{border-bottom:1px solid #cbd5e1;height:20px}</style></head><body><div class="grid">${slides.map((s, i) => `<div class="card"><small style="color:#4F46E5;font-weight:700">SLIDE ${i + 1}</small><h3>${esc(s.title)}</h3><p style="white-space:pre-wrap">${esc(s.body)}</p><div class="line"></div><div class="line"></div><div class="line"></div></div>`).join('')}</div></body></html>`;
        downloadFile((titleInput.value || 'deck').replace(/\.[^.]+$/, '') + '-handout.html', html, 'text/html');
      })
    );

    main.append(stage, notesBox);
    body.append(strip, main);
    suite.append(topBar, rbar, body);
    host.append(suite);
    renderSlide();

    const loadDeck = text => {
      const blocks = String(text || '').split(/\n---+\n/).map(b => b.trim()).filter(Boolean);
      if (blocks.length) {
        slides.length = 0;
        blocks.forEach(blk => {
          const ls = blk.split(/\r?\n/);
          const t = (ls[0] || 'Slide').replace(/^#+\s*/, '');
          const rest = ls.slice(1).join('\n').trim();
          slides.push({ title: t, sub: '', body: rest, notes: '' });
        });
        idx = 0; renderSlide();
      }
    };
    return { suite, bridge: { get value() { return ''; }, set value(v) { loadDeck(v); } } };
  }

  // ===================== PUBLIC DocsAPI SHIM =====================
  window.DocsAPI = {
    DocEditor: function (containerId, config) {
      const host = document.getElementById(containerId);
      const title = config?.document?.title || 'Untitled.docx';
      const app = detectApp(title);
      if (host) host.replaceChildren();
      const mounted = host
        ? (app === 'sheets' ? mountSheets(host, title) : app === 'slides' ? mountSlides(host, title) : mountWriter(host, title))
        : { bridge: { value: '' } };
      this._textarea = mounted.bridge;
      this.destroyEditor = () => { if (host) host.replaceChildren(); };
    }
  };
})();
