// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const codes = {
  pdf: 513,
  docx: 65, doc: 66, odt: 67, rtf: 68, txt: 69, md: 92, markdown: 92, docm: 75, dotx: 76,
  html: 70, htm: 70, tex: 95, epub: 96, json: 97, xml: 98,
  pptx: 129, ppt: 130, odp: 131, ppsx: 132, potx: 135,
  xlsx: 257, xls: 258, ods: 259, csv: 260, xlsm: 261, xltx: 262, tsv: 263, sqlite: 264, db: 264, parquet: 265
};
const canonical = {
  doc: 'docx', rtf: 'docx', txt: 'docx', md: 'docx', markdown: 'docx', docm: 'docx', dotx: 'docx',
  html: 'docx', htm: 'docx', tex: 'docx', epub: 'docx',
  xls: 'xlsx', csv: 'xlsx', tsv: 'xlsx', xlsm: 'xlsx', xltx: 'xlsx',
  ppt: 'pptx', ppsx: 'pptx', potx: 'pptx'
};
const outputFormats = {
  pdf: ['pdf', 'docx'],
  word: ['docx', 'odt', 'rtf', 'txt', 'md', 'html', 'tex', 'epub', 'pdf'],
  cell: ['xlsx', 'ods', 'csv', 'tsv', 'json', 'pdf'],
  slide: ['pptx', 'ppsx', 'odp', 'pdf', 'handout-pdf', 'png-deck', 'jpg-deck'],
  data: ['json', 'xml', 'csv', 'tsv']
};
const mimeTypes = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ppsx: 'application/vnd.openxmlformats-officedocument.presentationml.slideshow',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  odp: 'application/vnd.oasis.opendocument.presentation',
  pdf: 'application/pdf',
  rtf: 'application/rtf',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  html: 'text/html',
  htm: 'text/html',
  tex: 'application/x-tex',
  epub: 'application/epub+zip',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  xml: 'application/xml',
  xls: 'application/vnd.ms-excel',
  sqlite: 'application/vnd.sqlite3',
  db: 'application/vnd.sqlite3',
  parquet: 'application/vnd.apache.parquet'
};
function kind(format) {
  const f = String(format || '').toLowerCase();
  if (f === 'pdf') return 'pdf';
  if (['docx', 'odt', 'md', 'markdown', 'html', 'htm', 'tex', 'epub', 'rtf', 'txt'].includes(f)) return 'word';
  if (['xlsx', 'ods', 'csv', 'tsv', 'xls', 'sqlite', 'db', 'parquet'].includes(f)) return 'cell';
  if (['pptx', 'odp', 'ppsx'].includes(f)) return 'slide';
  if (['json', 'xml'].includes(f)) return 'data';
  return null;
}
function output(input, format) {
  if (!(input instanceof Uint8Array) || (input.length < 1 && !['txt', 'csv', 'tsv'].includes(format)) || input.length > 512 * 1024 * 1024) {
    throw Error('Invalid document output');
  }
  const bytes = Buffer.from(input);
  if (format === 'pdf' || format === 'handout-pdf') {
    if (bytes.subarray(0, 5).toString() !== '%PDF-') throw Error('Invalid PDF output');
  } else if (format === 'rtf') {
    if (!bytes.subarray(0, 6).toString().startsWith('{\\rtf')) throw Error('Invalid RTF output');
  } else if (['txt', 'csv', 'tsv', 'md', 'html', 'tex', 'json', 'xml'].includes(format)) {
    try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw Error('Invalid UTF-8 output'); }
    if (bytes.includes(0)) throw Error('Invalid text output');
  } else if (!['docx', 'odt', 'xlsx', 'ods', 'pptx', 'ppsx', 'odp', 'epub'].includes(format) || bytes[0] !== 80 || bytes[1] !== 75) {
    throw Error('Invalid document output');
  }
  return bytes;
}
module.exports = { codes, canonical, exports: outputFormats, mimeTypes, kind, output };
