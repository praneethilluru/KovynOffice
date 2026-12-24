// SPDX-License-Identifier: AGPL-3.0-only
// Local Version Snapshots (Time-Machine) for KovynOffice.
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const SAFE_ID = /^[a-zA-Z0-9_-]{4,80}$/;

function docKey(identifier) {
  return crypto.createHash('sha256').update(String(identifier || 'untitled')).digest('hex').slice(0, 24);
}

function assertSnapshotId(id) {
  if (!SAFE_ID.test(String(id || ''))) throw Error('Invalid snapshot id');
  return String(id);
}

class SnapshotStore {
  constructor(profileDir, { maxPerDocument = 30, maxBytes = 256 * 1024 * 1024 } = {}) {
    this.root = path.join(path.resolve(profileDir), 'snapshots');
    this.maxPerDocument = maxPerDocument;
    this.maxBytes = maxBytes;
  }

  dirFor(docId) {
    return path.join(this.root, docKey(docId));
  }

  async save({ docId, name = 'Untitled', format = 'docx', data, stats = {}, label = '' }) {
    if (!docId) throw Error('Missing document identifier');
    const buf = Buffer.isBuffer(data) ? data : data instanceof Uint8Array ? Buffer.from(data) : Buffer.from(String(data ?? ''), 'utf8');
    if (buf.length > this.maxBytes) throw Error('Snapshot exceeds size limit');

    const dir = this.dirFor(docId);
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const id = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const ext = String(format || 'bin').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
    const record = {
      id,
      docId: String(docId),
      name: path.basename(String(name)).slice(0, 200),
      format: ext,
      label: String(label || '').slice(0, 80),
      createdAt: new Date().toISOString(),
      bytes: buf.length,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      stats: {
        words: Number.isFinite(stats.words) ? stats.words : null,
        sheets: Number.isFinite(stats.sheets) ? stats.sheets : null,
        slides: Number.isFinite(stats.slides) ? stats.slides : null
      },
      filename: `${id}.${ext}`
    };

    const dataPath = path.join(dir, record.filename);
    const metaPath = path.join(dir, `${id}.json`);
    const tmpData = dataPath + '.tmp';
    const tmpMeta = metaPath + '.tmp';
    await fs.writeFile(tmpData, buf, { mode: 0o600 });
    await fs.rename(tmpData, dataPath);
    await fs.writeFile(tmpMeta, JSON.stringify(record, null, 2), { mode: 0o600 });
    await fs.rename(tmpMeta, metaPath);

    await this.prune(docId);
    return record;
  }

  async list(docId) {
    const dir = this.dirFor(docId);
    let entries;
    try { entries = await fs.readdir(dir); }
    catch (err) { if (err.code === 'ENOENT') return []; throw err; }
    const out = [];
    for (const file of entries) {
      if (!file.endsWith('.json')) continue;
      try {
        const rec = JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'));
        if (rec && rec.id && rec.filename) out.push(rec);
      } catch {}
    }
    return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  async restore(docId, snapshotId) {
    assertSnapshotId(snapshotId);
    const dir = this.dirFor(docId);
    const metaPath = path.join(dir, `${snapshotId}.json`);
    const record = JSON.parse(await fs.readFile(metaPath, 'utf8'));
    const safeFile = path.basename(record.filename);
    const dataPath = path.join(dir, safeFile);
    if (!dataPath.startsWith(path.resolve(dir) + path.sep)) throw Error('Blocked snapshot path');
    const data = await fs.readFile(dataPath);
    const hash = crypto.createHash('sha256').update(data).digest('hex');
    if (record.sha256 && hash !== record.sha256) throw Error('Snapshot integrity check failed');
    return { record, data };
  }

  async saveCopy(docId, snapshotId, targetPath) {
    const { data, record } = await this.restore(docId, snapshotId);
    const resolved = path.resolve(String(targetPath));
    await fs.mkdir(path.dirname(resolved), { recursive: true });
    await fs.writeFile(resolved, data);
    return { path: resolved, bytes: data.length, record };
  }

  async remove(docId, snapshotId) {
    assertSnapshotId(snapshotId);
    const dir = this.dirFor(docId);
    const metaPath = path.join(dir, `${snapshotId}.json`);
    try {
      const record = JSON.parse(await fs.readFile(metaPath, 'utf8'));
      const safeFile = path.basename(record.filename);
      await fs.rm(path.join(dir, safeFile), { force: true });
    } catch {}
    await fs.rm(metaPath, { force: true });
  }

  async prune(docId) {
    const list = await this.list(docId);
    for (const stale of list.slice(this.maxPerDocument)) {
      await this.remove(docId, stale.id);
    }
  }
}

module.exports = { SnapshotStore, docKey };
