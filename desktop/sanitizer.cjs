// SPDX-License-Identifier: AGPL-3.0-only
// Privacy-First Document Sanitizer (metadata scrubber) + Reading Analytics.
'use strict';
const zlib = require('node:zlib');
const { createZip } = require('./format-handlers.cjs');

// Parse standard ZIP entries (STORE/DEFLATE) safely without external dependencies
function readZipEntries(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw Error('Not a valid ZIP/OOXML container');
  const total = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const entries = [];
  let pos = cdOffset;
  for (let i = 0; i < total; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    const lfhNameLen = buf.readUInt16LE(localOffset + 26);
    const lfhExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lfhNameLen + lfhExtraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);
    const data = method === 0 ? Buffer.from(compData) : method === 8 ? zlib.inflateRawSync(compData) : Buffer.from(compData);
    entries.push({ name, data });
  }
  return entries;
}

// Scrub author, lastModifiedBy, company, revision timestamps, comments, and tracked-change authors
function sanitizeOoxml(buffer) {
  const entries = readZipEntries(buffer);
  const scrubbed = [];
  const nextEntries = [];
  for (const entry of entries) {
    const lower = entry.name.toLowerCase();
    if (lower === 'word/comments.xml' || lower === 'word/commentsextended.xml' || lower === 'word/people.xml') {
      scrubbed.push(entry.name);
      continue;
    }
    if (lower === 'docprops/core.xml') {
      const cleanCore = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title></dc:title><dc:subject></dc:subject><dc:creator></dc:creator><cp:keywords></cp:keywords><dc:description></dc:description><cp:lastModifiedBy></cp:lastModifiedBy><cp:revision>1</cp:revision>
</cp:coreProperties>`;
      scrubbed.push(entry.name);
      nextEntries.push({ name: entry.name, data: Buffer.from(cleanCore, 'utf8') });
      continue;
    }
    if (lower === 'docprops/app.xml') {
      const xml = entry.data.toString('utf8')
        .replace(/<Company>[\s\S]*?<\/Company>/gi, '<Company></Company>')
        .replace(/<Manager>[\s\S]*?<\/Manager>/gi, '<Manager></Manager>')
        .replace(/<Application>[\s\S]*?<\/Application>/gi, '<Application>KovynOffice</Application>');
      scrubbed.push(entry.name);
      nextEntries.push({ name: entry.name, data: Buffer.from(xml, 'utf8') });
      continue;
    }
    if (lower === 'word/document.xml') {
      const xml = entry.data.toString('utf8')
        .replace(/\bw:author="[^"]*"/g, 'w:author=""')
        .replace(/\bw:date="[^"]*"/g, 'w:date="2000-01-01T00:00:00Z"');
      nextEntries.push({ name: entry.name, data: Buffer.from(xml, 'utf8') });
      continue;
    }
    nextEntries.push(entry);
  }
  return { buffer: createZip(nextEntries), scrubbed };
}

// Writer Reading Analytics: word count, char count, reading time, Flesch-Kincaid grade
function countSyllables(word) {
  const w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function analyzeReading(text, { wordGoal = 0 } = {}) {
  const raw = String(text || '');
  const wordsArr = raw.match(/\b[\w'-]+\b/g) || [];
  const words = wordsArr.length;
  const characters = raw.length;
  const charactersNoSpaces = raw.replace(/\s/g, '').length;
  const sentences = Math.max(1, (raw.match(/[.!?]+/g) || []).length);
  const paragraphs = raw.split(/\r?\n\s*\r?\n/).filter(p => p.trim()).length;
  const syllables = wordsArr.reduce((sum, w) => sum + countSyllables(w), 0);
  const readingMinutes = Math.max(words ? 1 : 0, Math.ceil(words / 225));
  const fkGrade = words
    ? Math.max(0, Number((0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59).toFixed(1)))
    : 0;
  const readability = fkGrade <= 6 ? 'Easy' : fkGrade <= 10 ? 'Standard' : fkGrade <= 14 ? 'College' : 'Academic';
  const goalPct = wordGoal > 0 ? Math.min(100, Math.round((words / wordGoal) * 100)) : 0;
  return { words, characters, charactersNoSpaces, sentences, paragraphs, readingMinutes, fkGrade, readability, wordGoal, goalPct };
}

module.exports = { readZipEntries, sanitizeOoxml, analyzeReading };
