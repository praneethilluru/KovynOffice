// SPDX-License-Identifier: AGPL-3.0-only
// Sheets Quick Data Profiler & Cleaner for KovynOffice.
'use strict';

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cleaned = String(value).trim().replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function profileColumn(values, name = 'Column') {
  const total = values.length;
  let nulls = 0;
  const uniqueSet = new Set();
  const nums = [];

  for (const v of values) {
    if (v === null || v === undefined || String(v).trim() === '') {
      nulls++;
    } else {
      uniqueSet.add(String(v).trim());
      const num = toNumber(v);
      if (num !== null) nums.push(num);
    }
  }

  let min = null, max = null, mean = null, median = null;
  if (nums.length) {
    const sorted = [...nums].sort((a, b) => a - b);
    min = sorted[0];
    max = sorted[sorted.length - 1];
    mean = sorted.reduce((acc, n) => acc + n, 0) / sorted.length;
    const mid = Math.floor(sorted.length / 2);
    median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  return {
    name,
    count: total,
    nonNull: total - nulls,
    nulls,
    unique: uniqueSet.size,
    numericCount: nums.length,
    min,
    max,
    mean: mean === null ? null : Number(mean.toFixed(4)),
    median: median === null ? null : Number(median.toFixed(4))
  };
}

function profileSheet(rows, { hasHeader = true } = {}) {
  if (!Array.isArray(rows) || !rows.length) return { rowCount: 0, columnCount: 0, columns: [] };
  const headers = hasHeader
    ? rows[0].map((h, i) => String(h ?? '').trim() || `Column ${i + 1}`)
    : rows[0].map((_v, i) => `Column ${i + 1}`);
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const width = Math.max(...rows.map(r => (Array.isArray(r) ? r.length : 0)));
  const columns = [];
  for (let c = 0; c < width; c++) {
    const colValues = dataRows.map(r => (Array.isArray(r) ? r[c] : undefined));
    columns.push(profileColumn(colValues, headers[c] || `Column ${c + 1}`));
  }
  return { rowCount: dataRows.length, columnCount: width, columns };
}

function removeDuplicateRows(rows, { hasHeader = true } = {}) {
  if (!Array.isArray(rows) || !rows.length) return { rows: [], removed: 0 };
  const header = hasHeader ? [rows[0]] : [];
  const body = hasHeader ? rows.slice(1) : rows;
  const seen = new Set();
  const kept = [];
  let removed = 0;
  for (const row of body) {
    const key = JSON.stringify((row || []).map(v => String(v ?? '').trim()));
    if (seen.has(key)) removed++;
    else { seen.add(key); kept.push(row); }
  }
  return { rows: [...header, ...kept], removed };
}

function trimWhitespaceRows(rows) {
  let trimmedCells = 0;
  const cleaned = (rows || []).map(row => (row || []).map(cell => {
    if (typeof cell !== 'string') return cell;
    const t = cell.trim().replace(/\s+/g, ' ');
    if (t !== cell) trimmedCells++;
    return t;
  }));
  return { rows: cleaned, trimmedCells };
}

module.exports = { profileColumn, profileSheet, removeDuplicateRows, trimWhitespaceRows };
