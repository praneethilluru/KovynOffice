// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

const formats = require('../../desktop/formats.cjs');
const handlers = require('../../desktop/format-handlers.cjs');
const { SnapshotStore } = require('../../desktop/snapshots.cjs');
const diff = require('../../desktop/diff-engine.cjs');
const profiler = require('../../desktop/data-profiler.cjs');
const sanitizer = require('../../desktop/sanitizer.cjs');
const templates = require('../../desktop/starter-templates.cjs');

test('formats registry covers all expanded document, data, and slide formats', () => {
  for (const ext of ['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'pdf', 'csv', 'tsv', 'rtf', 'txt', 'md', 'html', 'tex', 'epub', 'json', 'xml', 'ppsx', 'sqlite', 'db', 'parquet']) {
    assert.ok(formats.codes[ext], `missing code for ${ext}`);
    assert.ok(formats.mimeTypes[ext], `missing MIME type for ${ext}`);
  }
  assert.equal(formats.kind('tex'), 'word');
  assert.equal(formats.kind('tsv'), 'cell');
  assert.equal(formats.kind('ppsx'), 'slide');
  assert.equal(formats.kind('json'), 'data');
  assert.ok(formats.exports.slide.includes('handout-pdf'));
  assert.ok(formats.exports.word.includes('epub'));
});

test('decodeTextBuffer handles UTF-8, BOM, UTF-16LE, UTF-16BE, and Latin-1', () => {
  assert.equal(handlers.decodeTextBuffer(Buffer.from('hello', 'utf8')).encoding, 'utf-8');
  assert.deepEqual(
    handlers.decodeTextBuffer(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('hi', 'utf8')])),
    { text: 'hi', encoding: 'utf-8-bom' }
  );
  const le = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('ok', 'utf16le')]);
  assert.deepEqual(handlers.decodeTextBuffer(le), { text: 'ok', encoding: 'utf-16le' });
  const be = Buffer.from([0xfe, 0xff, 0x00, 0x41, 0x00, 0x42]);
  assert.deepEqual(handlers.decodeTextBuffer(be), { text: 'AB', encoding: 'utf-16be' });
  const lat = Buffer.from([0xe9, 0x20, 0x61]); // invalid UTF-8
  assert.equal(handlers.decodeTextBuffer(lat).encoding, 'latin1');
});

test('RTF export and import round-trip basic text', () => {
  const rtf = handlers.textToRtf('Hello KovynOffice\nSecond line', 'Sample');
  assert.ok(rtf.startsWith('{\\rtf'));
  assert.equal(handlers.rtfToText(rtf), 'Hello KovynOffice\nSecond line');
});

test('styled HTML export includes watermark and UTC timestamp footer', () => {
  const html = handlers.exportStyledHtml({ title: 'Report', bodyText: '# Heading\n\nBody text', watermark: 'CONFIDENTIAL', timestamp: true });
  assert.ok(html.includes('CONFIDENTIAL'));
  assert.ok(html.includes('<h1>Heading</h1>'));
  assert.ok(html.includes('UTC'));
  assert.ok(html.includes('KovynOffice'));
});

test('LaTeX <-> Markdown conversion handles sections, bold, equations, and tables', () => {
  const tex = '\\begin{document}\\title{Paper}\\section{Intro}\\textbf{Key} \\begin{equation}E=mc^2\\end{equation}\\begin{tabular}{ll}A & B \\\\ 1 & 2\\end{tabular}\\end{document}';
  const md = handlers.latexToMarkdown(tex);
  assert.ok(md.includes('# Paper'));
  assert.ok(md.includes('## Intro'));
  assert.ok(md.includes('**Key**'));
  assert.ok(md.includes('| A | B |'));
  const back = handlers.markdownToLatex('# Title\n\nBody');
  assert.ok(back.includes('\\documentclass'));
  assert.ok(back.includes('\\section{Title}'));
});

test('EPUB 3 export generates a valid ZIP archive with required files', () => {
  const epub = handlers.exportEpub({ title: 'Handbook', author: 'Praneeth Reddy', paragraphs: ['Chapter one text.'] });
  assert.equal(epub[0], 0x50);
  assert.equal(epub[1], 0x4b);
  const names = sanitizer.readZipEntries(epub).map(e => e.name);
  assert.ok(names.includes('mimetype'));
  assert.ok(names.includes('META-INF/container.xml'));
  assert.ok(names.includes('OEBPS/content.opf'));
  assert.ok(names.includes('OEBPS/chapter1.xhtml'));
});

test('TSV, JSON<->Sheet, JSON/XML highlighter, XLS guard, Chart SVG, and Handout HTML', () => {
  const rows = handlers.parseDelimited('a\tb\n1\t"two\tcols"', '\t');
  assert.deepEqual(rows, [['a', 'b'], ['1', 'two\tcols']]);
  assert.ok(handlers.serializeDelimited(rows, '\t').includes('"two\tcols"'));

  const sheet = handlers.jsonArrayToSheet([{ name: 'Alice', score: 95 }, { name: 'Bob', score: 88 }]);
  assert.deepEqual(sheet[0], ['name', 'score']);
  assert.deepEqual(handlers.sheetToJsonArray(sheet), [{ name: 'Alice', score: 95 }, { name: 'Bob', score: 88 }]);

  assert.ok(handlers.highlightJson('{"ok":true}').html.includes('kv-hl-key'));
  assert.ok(handlers.highlightXml('<doc id="1"/>').html.includes('kv-hl-tag'));

  const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  assert.equal(handlers.inspectXls(ole).valid, true);
  assert.equal(handlers.inspectXls(Buffer.from('not-xls')).valid, false);

  const svgBar = handlers.chartToSvg({ title: 'Q1', type: 'bar', labels: ['Jan', 'Feb'], values: [10, 20] });
  assert.ok(svgBar.startsWith('<svg') && svgBar.includes('<rect'));
  const svgLine = handlers.chartToSvg({ title: 'Trend', type: 'line', labels: ['A', 'B'], values: [5, 15] });
  assert.ok(svgLine.includes('<polyline'));

  const handout = handlers.buildHandoutHtml([{ title: 'S1', summary: 'One' }, { title: 'S2', summary: 'Two' }], 2);
  assert.ok(handout.includes('cols-1') && handout.includes('notes-lines'));
});

test('SnapshotStore saves, lists, restores, checks integrity, and blocks path traversal', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kv-snap-'));
  try {
    const store = new SnapshotStore(dir, { maxPerDocument: 2 });
    const s1 = await store.save({ docId: 'doc-1', name: 'notes.md', format: 'md', data: 'v1', label: 'first' });
    const s2 = await store.save({ docId: 'doc-1', name: 'notes.md', format: 'md', data: 'v2', label: 'second' });
    const restored = await store.restore('doc-1', s2.id);
    assert.equal(restored.data.toString('utf8'), 'v2');
    const list = await store.list('doc-1');
    assert.equal(list.length, 2);
    await store.save({ docId: 'doc-1', name: 'notes.md', format: 'md', data: 'v3', label: 'third' });
    assert.equal((await store.list('doc-1')).length, 2);
    await assert.rejects(() => store.restore('doc-1', '../evil'), /Invalid snapshot id/);
    assert.ok(s1.sha256.length === 64);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Diff engine, Data profiler, Document sanitizer, Reading analytics, and Templates', () => {
  const redline = diff.renderRedlineHtml('line one\nline two', 'line one\nline TWO\nline three');
  assert.equal(redline.summary.added, 2);
  assert.equal(redline.summary.removed, 1);
  assert.ok(diff.extractDocxXmlText('<w:p><w:r><w:t>Hello</w:t></w:r></w:p>').includes('Hello'));

  const prof = profiler.profileSheet([
    ['Name', 'Score'],
    ['Alice', '90'],
    ['Bob', '80'],
    ['Alice', '90'],
    ['Cara', '']
  ]);
  assert.equal(prof.rowCount, 4);
  assert.equal(prof.columns[1].nulls, 1);
  assert.equal(prof.columns[1].min, 80);
  assert.equal(prof.columns[1].max, 90);
  const dedup = profiler.removeDuplicateRows([['A'], ['1'], ['1'], ['2']]);
  assert.equal(dedup.removed, 1);
  const trimmed = profiler.trimWhitespaceRows([['  hello   world  ']]);
  assert.equal(trimmed.rows[0][0], 'hello world');

  // Build synthetic OOXML ZIP containing metadata & comments
  const fakeDocx = handlers.createZip([
    { name: 'docProps/core.xml', data: '<dc:creator>Secret Author</dc:creator>' },
    { name: 'docProps/app.xml', data: '<Properties><Company>Secret Corp</Company><Application>Other</Application></Properties>' },
    { name: 'word/comments.xml', data: '<comments>Private comment</comments>' },
    { name: 'word/document.xml', data: '<w:document><w:ins w:author="Bob" w:date="2026-01-01"/></w:document>' }
  ]);
  const clean = sanitizer.sanitizeOoxml(fakeDocx);
  const outEntries = sanitizer.readZipEntries(clean.buffer);
  assert.ok(!outEntries.some(e => e.name === 'word/comments.xml'));
  assert.ok(!outEntries.find(e => e.name === 'docProps/core.xml').data.toString().includes('Secret Author'));
  assert.ok(!outEntries.find(e => e.name === 'docProps/app.xml').data.toString().includes('Secret Corp'));
  assert.ok(!outEntries.find(e => e.name === 'word/document.xml').data.toString().includes('Bob'));

  const stats = sanitizer.analyzeReading('KovynOffice is a fast, private, offline office suite.', { wordGoal: 100 });
  assert.equal(stats.words, 8);
  assert.equal(stats.goalPct, 8);

  const list = templates.listTemplates();
  assert.equal(list.length, 5);
  assert.ok(templates.getTemplate('ats-tech-resume').content.includes('Experience'));
});

test('locale.load falls back to built-in English when desktop-home assets are absent', async () => {
  const locale = require('../../desktop/locale.cjs');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kv-empty-assets-'));
  try {
    const info = await locale.load(dir, ['en-US']);
    assert.equal(info.language, 'en');
    assert.ok(info.strings.home);
    assert.ok(info.strings.noRecent);
    assert.ok(info.strings.error && info.strings.error !== 'error');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('resources.response falls back to standalone-assets when missing from manifest', async () => {
  const resources = require('../../desktop/resources.cjs');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kv-manifest-'));
  try {
    const shell = path.resolve(__dirname, '../../desktop');
    const handler = resources.response;
    const transport = { files: {}, packed: { archive: '', files: {} }, html: new Map(), fetch: () => new Response('Missing', { status: 404 }) };
    const r = await handler(new Request(resources.ORIGIN + '/example/local-assets/desktop-home/home.css'), dir, shell, transport);
    assert.equal(r.status, 200);
    assert.ok((await r.text()).includes('.rail-item'));
    const r2 = await handler(new Request(resources.ORIGIN + '/example/local-assets/web-apps/apps/api/documents/api.js'), dir, shell, transport);
    assert.equal(r2.status, 200);
    assert.ok((await r2.text()).includes('KovynStandalone'));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
