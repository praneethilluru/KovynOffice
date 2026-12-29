// SPDX-License-Identifier: AGPL-3.0-only
// Built-in PDF Reader & Annotation Overlay with local highlight/note persistence.
(() => {
  'use strict';
  let overlay = null;
  let current = { id: 'default', name: 'Document.pdf', url: '', zoom: 100, page: 1, notes: [] };

  function storageKey(id) {
    return 'kovyn-pdf-notes:' + String(id || 'default');
  }
  function loadNotes(id) {
    try { return JSON.parse(localStorage.getItem(storageKey(id)) || '[]'); }
    catch { return []; }
  }
  function saveNotes(id, notes) {
    try { localStorage.setItem(storageKey(id), JSON.stringify(notes)); } catch {}
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'kv-pdf-overlay';
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="kv-pdf-bar">
        <span class="kv-pdf-title"></span>
        <input class="kv-pdf-search" type="search" placeholder="Search PDF text…" aria-label="Search PDF text">
        <button type="button" class="kv-pdf-btn" data-act="zoom-out">−</button>
        <span class="kv-pdf-zoom" style="font-size:12px;min-width:42px;text-align:center">100%</span>
        <button type="button" class="kv-pdf-btn" data-act="zoom-in">+</button>
        <button type="button" class="kv-pdf-btn" data-act="add-note">+ Note / Highlight</button>
        <button type="button" class="kv-pdf-btn kv-pdf-btn-primary" data-act="to-docx">Convert to DOCX</button>
        <button type="button" class="kv-pdf-btn" data-act="close">Close</button>
      </div>
      <div class="kv-pdf-body">
        <aside class="kv-pdf-thumbs" aria-label="Page thumbnails"></aside>
        <main class="kv-pdf-stage"><iframe class="kv-pdf-frame" title="PDF preview"></iframe></main>
        <aside class="kv-pdf-notes" aria-label="Annotations">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--kv-text-3,#94A3B8);margin-bottom:10px">Annotations</div>
          <div class="kv-pdf-note-list"></div>
        </aside>
      </div>`;
    document.body.append(overlay);

    overlay.addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'close') {
        close();
        window.dispatchEvent(new CustomEvent('kovyn:return-home'));
      }
      else if (act === 'zoom-in') setZoom(Math.min(250, current.zoom + 15));
      else if (act === 'zoom-out') setZoom(Math.max(50, current.zoom - 15));
      else if (act === 'add-note') {
        const text = window.prompt('Highlight or note text for page ' + current.page + ':');
        if (text && text.trim()) {
          current.notes.push({ page: current.page, text: text.trim(), at: new Date().toISOString() });
          saveNotes(current.id, current.notes);
          renderNotes();
        }
      } else if (act === 'to-docx') {
        window.dispatchEvent(new CustomEvent('kovyn:convert-pdf-to-docx', { detail: { id: current.id, name: current.name } }));
        if (window.KovynUI?.toast) window.KovynUI.toast('Queued conversion to editable DOCX for ' + current.name);
      }
    });
    return overlay;
  }

  function renderNotes() {
    if (!overlay) return;
    const list = overlay.querySelector('.kv-pdf-note-list');
    list.replaceChildren();
    if (!current.notes.length) {
      const empty = document.createElement('p');
      empty.style.cssText = 'font-size:12px;color:var(--kv-text-3,#94A3B8)';
      empty.textContent = 'No annotations yet. Use "+ Note / Highlight" to add one.';
      list.append(empty);
      return;
    }
    current.notes.forEach((n, idx) => {
      const item = document.createElement('div');
      item.className = 'kv-pdf-note-item';
      const meta = document.createElement('div');
      meta.className = 'kv-note-meta';
      meta.textContent = `Page ${n.page} · ${new Date(n.at).toLocaleString()}`;
      const body = document.createElement('div');
      body.textContent = n.text;
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'Remove';
      del.style.cssText = 'margin-top:4px;font-size:11px;border:0;background:none;color:var(--kv-accent,#818CF8);cursor:pointer;padding:0';
      del.onclick = () => {
        current.notes.splice(idx, 1);
        saveNotes(current.id, current.notes);
        renderNotes();
      };
      item.append(meta, body, del);
      list.append(item);
    });
  }

  function setZoom(zoom) {
    current.zoom = zoom;
    if (!overlay) return;
    overlay.querySelector('.kv-pdf-zoom').textContent = zoom + '%';
    const frame = overlay.querySelector('.kv-pdf-frame');
    if (current.url) frame.src = `${current.url}#page=${current.page}&zoom=${zoom}`;
  }

  function open({ id = 'default', name = 'Document.pdf', url = '', pageCount = 6 } = {}) {
    const el = ensureOverlay();
    current = { id, name, url, zoom: 100, page: 1, notes: loadNotes(id) };
    el.querySelector('.kv-pdf-title').textContent = name;
    el.querySelector('.kv-pdf-zoom').textContent = '100%';
    const thumbs = el.querySelector('.kv-pdf-thumbs');
    thumbs.replaceChildren();
    for (let i = 1; i <= Math.max(1, Math.min(200, pageCount)); i++) {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = 'kv-pdf-thumb' + (i === 1 ? ' active' : '');
      t.textContent = 'Page ' + i;
      t.onclick = () => {
        current.page = i;
        thumbs.querySelectorAll('.kv-pdf-thumb').forEach(b => b.classList.remove('active'));
        t.classList.add('active');
        setZoom(current.zoom);
      };
      thumbs.append(t);
    }
    const frame = el.querySelector('.kv-pdf-frame');
    frame.src = url ? `${url}#page=1&zoom=100` : 'about:blank';
    renderNotes();
    el.hidden = false;
  }

  function close() {
    if (overlay) {
      overlay.querySelector('.kv-pdf-frame').src = 'about:blank';
      overlay.hidden = true;
    }
  }

  window.KovynPdfViewer = { open, close };
})();
