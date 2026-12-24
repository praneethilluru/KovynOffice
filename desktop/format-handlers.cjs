// SPDX-License-Identifier: AGPL-3.0-only
// Expanded format handlers for KovynOffice: RTF, HTML, LaTeX, EPUB, JSON/XML, TSV, XLS guard,
// JSON<->Sheet, Chart-to-SVG, Presentation Handout PDF/SVG Deck, and encoding fallback decoding.
'use strict';
const zlib = require('node:zlib');
const path = require('node:path');
const { execFile } = require('node:child_process');

// --- Safe encoding decoder (UTF-8 / UTF-16LE / UTF-16BE / Latin-1 fallback) ---
function decodeTextBuffer(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { text: bytes.subarray(3).toString('utf8'), encoding: 'utf-8-bom' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: bytes.subarray(2).toString('utf16le'), encoding: 'utf-16le' };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const swapped = Buffer.alloc(bytes.length - 2);
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      swapped[i - 2] = bytes[i + 1];
      swapped[i - 1] = bytes[i];
    }
    return { text: swapped.toString('utf16le'), encoding: 'utf-16be' };
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' };
  } catch {
    return { text: bytes.toString('latin1'), encoding: 'latin1' };
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str) {
  return escapeHtml(str);
}

// --- Minimal ZIP writer (STORE + DEFLATE) for EPUB 3 and OOXML helpers ---
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data, store = false } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const crc = crc32(raw);
    const body = store ? raw : zlib.deflateRawSync(raw, { level: 6 });
    const method = store ? 0 : 8;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0, 6);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(body.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);
    locals.push(lfh, nameBuf, body);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0, 8);
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(body.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);
    centrals.push(cdh, nameBuf);

    offset += lfh.length + nameBuf.length + body.length;
  }
  const cdSize = centrals.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, ...centrals, eocd]);
}

// --- RTF <-> Text ---
function rtfToText(rtf) {
  if (typeof rtf !== 'string' || !rtf.trimStart().startsWith('{\\rtf')) {
    throw Error('Not a valid RTF document');
  }
  let out = '';
  let skipDepth = 0;
  let depth = 0;
  const skipGroups = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'object', 'header', 'footer', 'generator']);
  for (let i = 0; i < rtf.length; i++) {
    const ch = rtf[i];
    if (ch === '{') {
      depth++;
      const look = rtf.slice(i + 1, i + 20).match(/^\\\*?\\?([a-z]+)/);
      if (look && (skipGroups.has(look[1]) || rtf[i + 1] === '\\' && rtf[i + 2] === '*')) {
        if (!skipDepth) skipDepth = depth;
      }
      continue;
    }
    if (ch === '}') {
      if (skipDepth === depth) skipDepth = 0;
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (skipDepth) continue;
    if (ch === '\\') {
      const next = rtf[i + 1];
      if (next === '\\' || next === '{' || next === '}') { out += next; i++; continue; }
      if (next === "'") {
        const hex = rtf.slice(i + 2, i + 4);
        if (/^[0-9a-f]{2}$/i.test(hex)) { out += String.fromCharCode(parseInt(hex, 16)); i += 3; continue; }
      }
      const ctrl = rtf.slice(i + 1).match(/^([a-z]+)(-?\d+)? ?/i);
      if (ctrl) {
        const word = ctrl[1];
        if (word === 'par' || word === 'line') out += '\n';
        else if (word === 'tab') out += '\t';
        else if (word === 'u' && ctrl[2]) {
          let code = parseInt(ctrl[2], 10);
          if (code < 0) code += 65536;
          out += String.fromCharCode(code);
          i += ctrl[0].length;
          if (rtf[i + 1] === '?') i++;
          continue;
        }
        i += ctrl[0].length;
        continue;
      }
      continue;
    }
    if (ch !== '\r' && ch !== '\n') out += ch;
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

function textToRtf(text, title = 'KovynOffice Document') {
  const esc = s => String(s).replace(/[\\{}]/g, '\\$&').replace(/[^\x20-\x7e]/g, ch => {
    const code = ch.charCodeAt(0);
    return `\\u${code > 32767 ? code - 65536 : code}?`;
  });
  const paras = String(text || '').split(/\r?\n/).map(line => esc(line) + '\\par').join('\n');
  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Inter;}}{\\info{\\title ${esc(title)}}{\\author Praneeth Reddy}}\\f0\\fs22\n${paras}\n}`;
}

// --- Clean Swiss-styled HTML export ---
function exportStyledHtml({ title = 'Document', bodyText = '', bodyHtml = '', watermark = '', timestamp = false } = {}) {
  const content = bodyHtml || String(bodyText).split(/\r?\n\r?\n/).map(p => {
    const trimmed = p.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('### ')) return `<h3>${escapeHtml(trimmed.slice(4))}</h3>`;
    if (trimmed.startsWith('## ')) return `<h2>${escapeHtml(trimmed.slice(3))}</h2>`;
    if (trimmed.startsWith('# ')) return `<h1>${escapeHtml(trimmed.slice(2))}</h1>`;
    return `<p>${escapeHtml(trimmed).replace(/\n/g, '<br>')}</p>`;
  }).filter(Boolean).join('\n');
  const wm = watermark ? `<div class="kv-watermark" aria-hidden="true">${escapeHtml(watermark)}</div>` : '';
  const ts = timestamp ? `<footer class="kv-doc-footer">Exported ${escapeHtml(new Date().toISOString().slice(0, 19).replace('T', ' '))} UTC · KovynOffice</footer>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light; }
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0F172A; background: #F8FAFC; margin: 0; padding: 48px 24px; line-height: 1.65; }
  main { position: relative; max-width: 780px; margin: 0 auto; background: #FFFFFF; padding: 56px 64px; border: 1px solid rgba(15,23,42,.1); border-radius: 12px; box-shadow: 0 8px 32px rgba(9,13,22,.06); overflow: hidden; }
  h1 { font-size: 2rem; letter-spacing: -0.025em; margin: 0 0 1rem; border-bottom: 2px solid #4F46E5; padding-bottom: 0.4rem; }
  h2 { font-size: 1.35rem; letter-spacing: -0.015em; margin: 2rem 0 0.75rem; color: #1E293B; }
  h3 { font-size: 1.1rem; margin: 1.4rem 0 0.5rem; color: #334155; }
  p { margin: 0 0 1rem; }
  table { border-collapse: collapse; width: 100%; margin: 1.2rem 0; font-size: 0.94rem; }
  th, td { border: 1px solid rgba(15,23,42,.14); padding: 8px 12px; text-align: left; }
  th { background: #F1F5F9; font-weight: 600; }
  code, pre { font-family: "JetBrains Mono", Consolas, monospace; background: #F1F5F9; border-radius: 4px; }
  code { padding: 2px 5px; font-size: 0.9em; }
  pre { padding: 14px; overflow-x: auto; }
  .kv-watermark { position: fixed; top: 45%; left: 50%; transform: translate(-50%, -50%) rotate(-32deg); font-size: 5rem; font-weight: 700; letter-spacing: 0.16em; color: rgba(79,70,229,0.08); pointer-events: none; user-select: none; }
  .kv-doc-footer { margin-top: 3rem; padding-top: 1rem; border-top: 1px solid rgba(15,23,42,.1); font-size: 0.8rem; color: #64748B; }
  @media print { body { background: #fff; padding: 0; } main { box-shadow: none; border: 0; padding: 0; } }
</style>
</head>
<body>${wm}<main>${content}${ts}</main></body>
</html>`;
}

// --- LaTeX (.tex) basic import/export ---
function latexToMarkdown(tex) {
  let s = String(tex || '');
  const bodyMatch = s.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  if (bodyMatch) s = bodyMatch[1];
  s = s.replace(/\\title\{([^}]*)\}/g, '# $1\n');
  s = s.replace(/\\section\*?\{([^}]*)\}/g, '\n## $1\n');
  s = s.replace(/\\subsection\*?\{([^}]*)\}/g, '\n### $1\n');
  s = s.replace(/\\subsubsection\*?\{([^}]*)\}/g, '\n#### $1\n');
  s = s.replace(/\\textbf\{([^}]*)\}/g, '**$1**');
  s = s.replace(/\\textit\{([^}]*)\}/g, '*$1*');
  s = s.replace(/\\emph\{([^}]*)\}/g, '*$1*');
  s = s.replace(/\\texttt\{([^}]*)\}/g, '`$1`');
  s = s.replace(/\\begin\{(?:itemize|enumerate)\}/g, '');
  s = s.replace(/\\end\{(?:itemize|enumerate)\}/g, '');
  s = s.replace(/\\item\s+/g, '- ');
  s = s.replace(/\\begin\{equation\*?\}([\s\S]*?)\\end\{equation\*?\}/g, '\n$$$$\n$1\n$$$$\n');
  s = s.replace(/\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/g, (_m, tbl) => {
    const rows = tbl.replace(/\\hline/g, '').split('\\\\').map(r => r.trim()).filter(Boolean);
    return rows.map((row, idx) => {
      const cols = row.split('&').map(c => c.trim());
      const line = '| ' + cols.join(' | ') + ' |';
      return idx === 0 ? line + '\n| ' + cols.map(() => '---').join(' | ') + ' |' : line;
    }).join('\n');
  });
  s = s.replace(/%.*$/gm, '');
  s = s.replace(/\\maketitle|\\tableofcontents/g, '');
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

function markdownToLatex(md, title = 'KovynOffice Document') {
  const esc = str => String(str)
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1');
  const lines = String(md || '').split(/\r?\n/);
  const body = lines.map(line => {
    if (line.startsWith('# ')) return `\\section{${esc(line.slice(2))}}`;
    if (line.startsWith('## ')) return `\\subsection{${esc(line.slice(3))}}`;
    if (line.startsWith('### ')) return `\\subsubsection{${esc(line.slice(4))}}`;
    if (line.startsWith('- ')) return `\\item ${esc(line.slice(2))}`;
    if (line.startsWith('$$') && line.endsWith('$$')) return `\\begin{equation*}\n${line.slice(2, -2).trim()}\n\\end{equation*}`;
    return esc(line);
  }).join('\n');
  return `\\documentclass[11pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage{amsmath,amssymb,booktabs}
\\title{${esc(title)}}
\\author{KovynOffice}
\\begin{document}
\\maketitle
${body}
\\end{document}
`;
}

// --- EPUB 3 exporter (produces a valid .epub ZIP archive) ---
function exportEpub({ title = 'KovynOffice Book', author = 'KovynOffice', paragraphs = [] } = {}) {
  const uid = 'urn:kovynoffice:' + Buffer.from(title).toString('hex').slice(0, 16);
  const body = (Array.isArray(paragraphs) ? paragraphs : String(paragraphs).split(/\r?\n\r?\n/))
    .filter(p => String(p).trim())
    .map(p => `<p>${escapeXml(String(p).trim())}</p>`).join('\n    ');
  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">${escapeXml(uid)}</dc:identifier>
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:creator>${escapeXml(author)}</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="chap1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine><itemref idref="chap1"/></spine>
</package>`;
  const nav = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><meta charset="utf-8"/><title>${escapeXml(title)}</title></head>
<body><nav epub:type="toc"><h1>${escapeXml(title)}</h1><ol><li><a href="chapter1.xhtml">${escapeXml(title)}</a></li></ol></nav></body>
</html>`;
  const chapter = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head><meta charset="utf-8"/><title>${escapeXml(title)}</title><style>body{font-family:serif;line-height:1.6;margin:1.5em;color:#0F172A}h1{font-family:sans-serif;border-bottom:2px solid #4F46E5;padding-bottom:.3em}</style></head>
<body><h1>${escapeXml(title)}</h1>
    ${body || '<p></p>'}
</body></html>`;
  return createZip([
    { name: 'mimetype', data: 'application/epub+zip', store: true },
    { name: 'META-INF/container.xml', data: '<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>' },
    { name: 'OEBPS/content.opf', data: contentOpf },
    { name: 'OEBPS/nav.xhtml', data: nav },
    { name: 'OEBPS/chapter1.xhtml', data: chapter }
  ]);
}

// --- JSON / XML structured formatting & syntax highlighting ---
function highlightJson(text) {
  const pretty = JSON.stringify(JSON.parse(text), null, 2);
  const html = pretty.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|[&<>])/g,
    match => {
      if (match === '&' || match === '<' || match === '>') return escapeHtml(match);
      let cls = 'kv-hl-num';
      if (/^"/.test(match)) cls = /:$/.test(match) ? 'kv-hl-key' : 'kv-hl-str';
      else if (/true|false/.test(match)) cls = 'kv-hl-bool';
      else if (/null/.test(match)) cls = 'kv-hl-null';
      return `<span class="${cls}">${escapeHtml(match)}</span>`;
    }
  );
  return { pretty, html };
}

function highlightXml(text) {
  const src = String(text || '');
  const html = escapeHtml(src).replace(
    /(&lt;\/?[a-zA-Z_][\w:.-]*|\/?&gt;|&quot;[^&]*&quot;)/g,
    m => m.startsWith('&quot;') ? `<span class="kv-hl-str">${m}</span>` : `<span class="kv-hl-tag">${m}</span>`
  );
  return { pretty: src, html };
}

// --- TSV <-> 2D array ---
function parseDelimited(text, delimiter = '\t') {
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell); cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function serializeDelimited(rows, delimiter = '\t') {
  return (rows || []).map(row => row.map(cell => {
    const s = String(cell ?? '');
    return s.includes(delimiter) || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(delimiter)).join('\n');
}

// --- JSON Array <-> 2D Sheet ---
function jsonArrayToSheet(jsonOrArray) {
  const arr = typeof jsonOrArray === 'string' ? JSON.parse(jsonOrArray) : jsonOrArray;
  if (!Array.isArray(arr)) throw Error('Expected a JSON array of objects or rows');
  if (!arr.length) return [];
  if (Array.isArray(arr[0])) return arr.map(r => r.map(v => v ?? ''));
  const cols = [...new Set(arr.flatMap(item => item && typeof item === 'object' ? Object.keys(item) : []))];
  return [cols, ...arr.map(item => cols.map(c => item?.[c] ?? ''))];
}

function sheetToJsonArray(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const headers = rows[0].map((h, i) => String(h ?? '').trim() || `column_${i + 1}`);
  return rows.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i] ?? null; });
    return obj;
  });
}

// --- Legacy XLS OLE2 magic detector ---
function inspectXls(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  const isOle = bytes.length >= 8 &&
    bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 && bytes[5] === 0xb1 && bytes[6] === 0x1a && bytes[7] === 0xe1;
  return { valid: isOle, format: isOle ? 'xls-biff8-ole2' : 'unknown', bytes: bytes.length };
}

// --- Chart-to-SVG exporter ---
function chartToSvg({ title = 'Chart', type = 'bar', labels = [], values = [], accent = '#4F46E5', width = 640, height = 360 } = {}) {
  const pad = { top: 52, right: 28, bottom: 52, left: 56 };
  const iw = width - pad.left - pad.right;
  const ih = height - pad.top - pad.bottom;
  const nums = values.map(v => Number(v) || 0);
  const maxVal = Math.max(1, ...nums);
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const y = pad.top + ih * (1 - f);
    const val = (maxVal * f).toFixed(maxVal >= 10 ? 0 : 1);
    return `<line x1="${pad.left}" y1="${y}" x2="${pad.left + iw}" y2="${y}" stroke="#CBD5E1" stroke-dasharray="3,3"/>` +
           `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748B">${val}</text>`;
  }).join('');
  let series = '';
  if (type === 'line' && nums.length) {
    const pts = nums.map((v, i) => {
      const x = pad.left + (nums.length === 1 ? iw / 2 : (i / (nums.length - 1)) * iw);
      const y = pad.top + ih * (1 - v / maxVal);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    series = `<polyline fill="none" stroke="${escapeXml(accent)}" stroke-width="2.5" points="${pts.join(' ')}"/>` +
      nums.map((v, i) => {
        const x = pad.left + (nums.length === 1 ? iw / 2 : (i / (nums.length - 1)) * iw);
        const y = pad.top + ih * (1 - v / maxVal);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#FFFFFF" stroke="${escapeXml(accent)}" stroke-width="2"/>`;
      }).join('');
  } else {
    const bw = Math.max(8, iw / Math.max(1, nums.length) * 0.62);
    const step = iw / Math.max(1, nums.length);
    series = nums.map((v, i) => {
      const h = (v / maxVal) * ih;
      const x = pad.left + i * step + (step - bw) / 2;
      const y = pad.top + ih - h;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" rx="4" fill="${escapeXml(accent)}"/>`;
    }).join('');
  }
  const xLabels = labels.map((lbl, i) => {
    const step = iw / Math.max(1, labels.length);
    const x = type === 'line' ? pad.left + (labels.length === 1 ? iw / 2 : (i / (labels.length - 1)) * iw) : pad.left + i * step + step / 2;
    return `<text x="${x.toFixed(1)}" y="${height - 20}" text-anchor="middle" font-size="11" fill="#475569">${escapeXml(String(lbl).slice(0, 14))}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" rx="10" fill="#FFFFFF" stroke="#E2E8F0"/>
  <text x="${pad.left}" y="30" font-family="Inter,system-ui,sans-serif" font-size="15" font-weight="600" fill="#0F172A">${escapeXml(title)}</text>
  ${gridLines}${series}${xLabels}
</svg>`;
}

// --- Presentation Handout HTML/PDF-ready layout (2 / 4 / 6 slides per page) & Contact Sheet ---
function buildHandoutHtml(slides = [], perPage = 4, deckTitle = 'Presentation Handout') {
  const n = [2, 4, 6].includes(Number(perPage)) ? Number(perPage) : 4;
  const cols = n === 2 ? 1 : 2;
  const pages = [];
  for (let i = 0; i < slides.length; i += n) {
    const slice = slides.slice(i, i + n);
    pages.push(`<section class="handout-page cols-${cols}">${slice.map((s, idx) => `
      <article class="handout-slot">
        <div class="slide-box">
          <div class="slide-num">Slide ${i + idx + 1}</div>
          <h3>${escapeHtml(s.title || `Slide ${i + idx + 1}`)}</h3>
          <p>${escapeHtml(s.summary || '')}</p>
        </div>
        <div class="notes-lines">${'<div></div>'.repeat(n === 2 ? 6 : 4)}</div>
      </article>`).join('')}</section>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(deckTitle)}</title>
<style>
  body{font-family:Inter,system-ui,sans-serif;background:#F8FAFC;color:#0F172A;margin:0;padding:24px}
  .handout-page{display:grid;gap:20px;max-width:960px;margin:0 auto 28px;padding:28px;background:#fff;border:1px solid #E2E8F0;page-break-after:always}
  .cols-1{grid-template-columns:1fr}.cols-2{grid-template-columns:1fr 1fr}
  .handout-slot{display:flex;gap:12px;align-items:stretch}
  .slide-box{flex:1.2;border:1px solid #CBD5E1;border-radius:6px;padding:12px;background:#F8FAFC}
  .slide-num{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#4F46E5;font-weight:600}
  .slide-box h3{margin:6px 0;font-size:14px}.slide-box p{margin:0;font-size:12px;color:#475569}
  .notes-lines{flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:4px 0}
  .notes-lines div{border-bottom:1px solid #CBD5E1;height:18px}
  @media print{body{background:#fff;padding:0}.handout-page{border:0;margin:0}}
</style></head><body>${pages.join('\n')}</body></html>`;
}

// --- SQLite / Parquet bridge via Python helper ---
function inspectDataFile(filename, maxRows = 100) {
  return new Promise((resolve, reject) => {
    const script = path.join(__dirname, 'helpers', 'data_bridge.py');
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    execFile(pythonCmd, [script, path.resolve(filename), String(Math.min(500, Math.max(1, Number(maxRows) || 100)))], {
      timeout: 10000,
      maxBuffer: 8 * 1024 * 1024
    }, (err, stdout, stderr) => {
      if (err) return reject(Error(stderr?.trim() || err.message || 'Data bridge failed'));
      try { resolve(JSON.parse(stdout)); }
      catch { reject(Error('Invalid response from data bridge')); }
    });
  });
}

module.exports = {
  decodeTextBuffer,
  createZip,
  escapeHtml,
  rtfToText,
  textToRtf,
  exportStyledHtml,
  latexToMarkdown,
  markdownToLatex,
  exportEpub,
  highlightJson,
  highlightXml,
  parseDelimited,
  serializeDelimited,
  jsonArrayToSheet,
  sheetToJsonArray,
  inspectXls,
  chartToSvg,
  buildHandoutHtml,
  inspectDataFile
};
