// SPDX-License-Identifier: AGPL-3.0-only
// Side-by-side Document Diff & Redline Compare engine for KovynOffice.
'use strict';
const { escapeHtml } = require('./format-handlers.cjs');

function lcsDiff(left, right) {
  const n = left.length;
  const m = right.length;
  // Guard against quadratic blowup on huge inputs by falling back to prefix/suffix diff
  if (n * m > 4_000_000) {
    let start = 0;
    while (start < n && start < m && left[start] === right[start]) start++;
    let endL = n - 1, endR = m - 1;
    while (endL >= start && endR >= start && left[endL] === right[endR]) { endL--; endR--; }
    const ops = [];
    for (let i = 0; i < start; i++) ops.push({ type: 'equal', value: left[i] });
    for (let i = start; i <= endL; i++) ops.push({ type: 'delete', value: left[i] });
    for (let i = start; i <= endR; i++) ops.push({ type: 'insert', value: right[i] });
    for (let i = endL + 1; i < n; i++) ops.push({ type: 'equal', value: left[i] });
    return ops;
  }
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (left[i] === right[j]) { ops.push({ type: 'equal', value: left[i++] }); j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push({ type: 'delete', value: left[i++] });
    else ops.push({ type: 'insert', value: right[j++] });
  }
  while (i < n) ops.push({ type: 'delete', value: left[i++] });
  while (j < m) ops.push({ type: 'insert', value: right[j++] });
  return ops;
}

function diffLines(oldText, newText) {
  const left = String(oldText ?? '').split(/\r?\n/);
  const right = String(newText ?? '').split(/\r?\n/);
  const ops = lcsDiff(left, right);
  const summary = { added: 0, removed: 0, unchanged: 0 };
  for (const op of ops) {
    if (op.type === 'insert') summary.added++;
    else if (op.type === 'delete') summary.removed++;
    else summary.unchanged++;
  }
  return { ops, summary };
}

function diffWords(oldText, newText) {
  const tokenize = s => String(s ?? '').match(/\S+|\s+/g) || [];
  return lcsDiff(tokenize(oldText), tokenize(newText));
}

function renderRedlineHtml(oldText, newText, { leftTitle = 'Original', rightTitle = 'Modified' } = {}) {
  const { ops, summary } = diffLines(oldText, newText);
  const rows = ops.map(op => {
    const cls = op.type === 'insert' ? 'kv-diff-add' : op.type === 'delete' ? 'kv-diff-del' : 'kv-diff-eq';
    const prefix = op.type === 'insert' ? '+ ' : op.type === 'delete' ? '− ' : '  ';
    return `<div class="kv-diff-line ${cls}">${prefix}${escapeHtml(op.value)}</div>`;
  }).join('');
  return {
    summary,
    html: `<div class="kv-diff-wrap">
      <div class="kv-diff-head"><span>${escapeHtml(leftTitle)} → ${escapeHtml(rightTitle)}</span>
      <span class="kv-diff-stats"><b class="add">+${summary.added}</b> <b class="del">−${summary.removed}</b> <span>=${summary.unchanged}</span></span></div>
      <div class="kv-diff-body">${rows}</div>
    </div>`
  };
}

// Lightweight XML text extractor for DOCX Buffers when comparing files locally
function extractDocxXmlText(xml) {
  return String(xml || '')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

module.exports = { lcsDiff, diffLines, diffWords, renderRedlineHtml, extractDocxXmlText };
