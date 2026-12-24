// SPDX-License-Identifier: AGPL-3.0-only
// Generates crisp, supersampled PNG, ICO, ICNS, tray, and DMG assets for KovynOffice
// using pure Node.js (zero native/external dependencies).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const ROOT = path.resolve(__dirname, '../..');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    const rowOff = y * (1 + w * 4);
    raw[rowOff] = 0; // filter none
    rgba.copy(raw, rowOff + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function parseHex(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function inRoundedRect(x, y, rx, ry, rw, rh, rad) {
  const cx = Math.max(rx + rad, Math.min(rx + rw - rad, x));
  const cy = Math.max(ry + rad, Math.min(ry + rh - rad, y));
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}

function roundedRectDist(x, y, rx, ry, rw, rh, rad) {
  const cx = rx + rw / 2, cy = ry + rh / 2;
  const qx = Math.abs(x - cx) - (rw / 2 - rad);
  const qy = Math.abs(y - cy) - (rh / 2 - rad);
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return out + inside - rad;
}

function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1];
    const xj = pts[j][0], yj = pts[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function blend(dst, r, g, b, a) {
  const sa = a;
  const da = dst[3];
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  dst[0] = (r * sa + dst[0] * da * (1 - sa)) / outA;
  dst[1] = (g * sa + dst[1] * da * (1 - sa)) / outA;
  dst[2] = (b * sa + dst[2] * da * (1 - sa)) / outA;
  dst[3] = outA;
}

const C_TILE_TOP = parseHex('#111827');
const C_TILE_BOT = parseHex('#090D16');
const C_RIM_TOP = parseHex('#334155');
const C_RIM_BOT = parseHex('#1E293B');
const C_WHITE = parseHex('#F8FAFC');
const C_INDIGO = parseHex('#4F46E5');
const C_INDIGO_HI = parseHex('#818CF8');
const C_GRID = parseHex('#94A3B8');

const UPPER_WING = [[440, 512], [630, 240], [748, 240], [748, 278], [552, 512]];
const UPPER_BEVEL = [[630, 240], [748, 240], [748, 278], [656, 388]];
const LOWER_WING = [[440, 512], [552, 512], [748, 746], [748, 784], [630, 784]];
const LOWER_CREASE = [[440, 512], [552, 512], [598, 567], [486, 567]];

function sampleLogo(ux, uy, opts) {
  const { macPad = false, maskable = false, monochrome = false } = opts;
  const out = [0, 0, 0, 0];
  let gx = ux, gy = uy;

  if (monochrome) {
    const mx = ux / 16, my = uy / 16;
    if (inRoundedRect(mx, my, 14, 10, 10, 44, 2) ||
        pointInPoly(mx, my, [[27, 32], [42, 10], [51, 10], [51, 13], [35, 32]]) ||
        pointInPoly(mx, my, [[27, 32], [35, 32], [51, 51], [51, 54], [42, 54]])) {
      return [0, 0, 0, 1];
    }
    return out;
  }

  if (maskable) {
    blend(out, ...C_TILE_TOP.map((v, i) => v + (C_TILE_BOT[i] - v) * (uy / 1024)), 1);
    gx = 512 + (ux - 512) / 0.78;
    gy = 512 + (uy - 512) / 0.78;
  } else {
    const rx = macPad ? 96 : 64;
    const rw = macPad ? 832 : 896;
    const rad = macPad ? 192 : 208;
    const d = roundedRectDist(ux, uy, rx, rx, rw, rw, rad);
    if (d <= 0) {
      const t = Math.max(0, Math.min(1, (uy - rx) / rw));
      blend(out,
        C_TILE_TOP[0] + (C_TILE_BOT[0] - C_TILE_TOP[0]) * t,
        C_TILE_TOP[1] + (C_TILE_BOT[1] - C_TILE_TOP[1]) * t,
        C_TILE_TOP[2] + (C_TILE_BOT[2] - C_TILE_TOP[2]) * t,
        1
      );
      if (d > -2.5) {
        blend(out,
          C_RIM_TOP[0] + (C_RIM_BOT[0] - C_RIM_TOP[0]) * t,
          C_RIM_TOP[1] + (C_RIM_BOT[1] - C_RIM_TOP[1]) * t,
          C_RIM_TOP[2] + (C_RIM_BOT[2] - C_RIM_TOP[2]) * t,
          0.68 * (1 - t) + 0.32 * t
        );
      }
      if (!macPad) {
        if ((Math.abs(ux - 276) < 0.8 || Math.abs(ux - 748) < 0.8) && uy > 140 && uy < 884) {
          blend(out, C_GRID[0], C_GRID[1], C_GRID[2], 0.06);
        }
        if (Math.abs(uy - 512) < 0.8 && ux > 140 && ux < 884) {
          blend(out, C_GRID[0], C_GRID[1], C_GRID[2], 0.06);
        }
      }
    }
    if (macPad) {
      gx = 512 + (ux - 512) / 0.92;
      gy = 512 + (uy - 512) / 0.92;
    }
  }

  // Swiss architectural folded-plane K mark (strictly clipped bevels)
  if (inRoundedRect(gx, gy, 276, 240, 116, 544, 20)) {
    blend(out, C_WHITE[0], C_WHITE[1], C_WHITE[2], 1);
  }
  if (pointInPoly(gx, gy, UPPER_WING)) {
    blend(out, C_INDIGO[0], C_INDIGO[1], C_INDIGO[2], 1);
    if (pointInPoly(gx, gy, UPPER_BEVEL)) {
      blend(out, C_INDIGO_HI[0], C_INDIGO_HI[1], C_INDIGO_HI[2], 1);
    }
  }
  if (pointInPoly(gx, gy, LOWER_WING)) {
    blend(out, C_WHITE[0], C_WHITE[1], C_WHITE[2], 1);
    if (pointInPoly(gx, gy, LOWER_CREASE)) {
      blend(out, C_INDIGO_HI[0], C_INDIGO_HI[1], C_INDIGO_HI[2], 1);
    }
  }
  return out;
}

function renderIcon(size, opts = {}) {
  const ss = size <= 64 ? 4 : size <= 256 ? 3 : 2;
  const rgba = Buffer.alloc(size * size * 4);
  const scale = 1024 / size;
  const inv = 1 / (ss * ss);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        const uy = (y + (sy + 0.5) / ss) * scale;
        for (let sx = 0; sx < ss; sx++) {
          const ux = (x + (sx + 0.5) / ss) * scale;
          const p = sampleLogo(ux, uy, opts);
          r += p[0] * p[3];
          g += p[1] * p[3];
          b += p[2] * p[3];
          a += p[3];
        }
      }
      const idx = (y * size + x) * 4;
      const outA = a * inv;
      if (outA > 0) {
        rgba[idx] = Math.round(Math.min(255, Math.max(0, r / a)));
        rgba[idx + 1] = Math.round(Math.min(255, Math.max(0, g / a)));
        rgba[idx + 2] = Math.round(Math.min(255, Math.max(0, b / a)));
        rgba[idx + 3] = Math.round(Math.min(255, Math.max(0, outA * 255)));
      }
    }
  }
  return encodePNG(size, size, rgba);
}

function buildICO(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(entries.length * 16);
  let offset = 6 + dir.length;
  for (let i = 0; i < entries.length; i++) {
    const { size, png } = entries[i];
    const base = i * 16;
    dir[base] = size >= 256 ? 0 : size;
    dir[base + 1] = size >= 256 ? 0 : size;
    dir[base + 2] = 0;
    dir[base + 3] = 0;
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += png.length;
  }
  return Buffer.concat([header, dir, ...entries.map(e => e.png)]);
}

function buildICNS(chunks) {
  let total = 8;
  const parts = [];
  for (const [type, png] of chunks) {
    const hdr = Buffer.alloc(8);
    hdr.write(type, 0, 4, 'ascii');
    hdr.writeUInt32BE(png.length + 8, 4);
    parts.push(hdr, png);
    total += png.length + 8;
  }
  const fileHdr = Buffer.alloc(8);
  fileHdr.write('icns', 0, 4, 'ascii');
  fileHdr.writeUInt32BE(total, 4);
  return Buffer.concat([fileHdr, ...parts]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq)) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderDmgBackground() {
  const w = 660, h = 420;
  const rgba = Buffer.alloc(w * h * 4);
  const top = parseHex('#0F172A'), bot = parseHex('#090D16');
  const ind1 = parseHex('#4F46E5'), ind2 = parseHex('#818CF8');
  const grid = parseHex('#94A3B8'), rule = parseHex('#1E293B');
  for (let y = 0; y < h; y++) {
    const ty = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const tx = x / (w - 1);
      const px = [
        top[0] + (bot[0] - top[0]) * ty,
        top[1] + (bot[1] - top[1]) * ty,
        top[2] + (bot[2] - top[2]) * ty,
        1
      ];
      if (y < 3) {
        blend(px,
          ind1[0] + (ind2[0] - ind1[0]) * tx,
          ind1[1] + (ind2[1] - ind1[1]) * tx,
          ind1[2] + (ind2[2] - ind1[2]) * tx,
          1
        );
      }
      if ((x === 170 || x === 490) && y >= 48 && y <= 372) blend(px, grid[0], grid[1], grid[2], 0.07);
      if (y === 228 && x >= 60 && x <= 600) blend(px, grid[0], grid[1], grid[2], 0.07);
      if (y === 358 && x >= 72 && x <= 588) blend(px, rule[0], rule[1], rule[2], 1);
      // Center drag arrow (anti-aliased capsule segments)
      const d = Math.min(
        distToSegment(x, y, 292, 228, 368, 228),
        distToSegment(x, y, 352, 212, 368, 228),
        distToSegment(x, y, 352, 244, 368, 228)
      );
      if (d < 2.8) {
        const alpha = Math.max(0, Math.min(1, 2.8 - d));
        blend(px, ind2[0], ind2[1], ind2[2], alpha);
      }
      const idx = (y * w + x) * 4;
      rgba[idx] = Math.round(px[0]);
      rgba[idx + 1] = Math.round(px[1]);
      rgba[idx + 2] = Math.round(px[2]);
      rgba[idx + 3] = 255;
    }
  }
  return encodePNG(w, h, rgba);
}

function write(rel, buf) {
  const full = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, buf);
}

function main() {
  const winSizes = [16, 24, 32, 48, 64, 128, 256];
  const linuxSizes = [16, 24, 32, 48, 64, 128, 256, 512];
  const cache = new Map();
  const get = (size, key, opts) => {
    const k = `${key}:${size}`;
    if (!cache.has(k)) cache.set(k, renderIcon(size, opts));
    return cache.get(k);
  };

  // Windows multi-size .ico
  const icoBuf = buildICO(winSizes.map(size => ({ size, png: get(size, 'std', {}) })));
  write('build/icon.ico', icoBuf);
  write('desktop/build/icon.ico', icoBuf);

  // macOS .icns with Dock squircle padding
  const icnsBuf = buildICNS([
    ['icp4', get(16, 'mac', { macPad: true })],
    ['icp5', get(32, 'mac', { macPad: true })],
    ['ic11', get(32, 'mac', { macPad: true })],
    ['icp6', get(64, 'mac', { macPad: true })],
    ['ic12', get(64, 'mac', { macPad: true })],
    ['ic07', get(128, 'mac', { macPad: true })],
    ['ic08', get(256, 'mac', { macPad: true })],
    ['ic13', get(256, 'mac', { macPad: true })],
    ['ic09', get(512, 'mac', { macPad: true })],
    ['ic14', get(512, 'mac', { macPad: true })],
    ['ic10', get(1024, 'mac', { macPad: true })],
  ]);
  write('build/icon.icns', icnsBuf);
  write('desktop/build/icon.icns', icnsBuf);
  write('tools/desktop/artwork/mac-icon.icns', icnsBuf);
  write('tools/desktop/artwork/mac-icon.png', get(1024, 'mac', { macPad: true }));

  // Linux hicolor PNGs + scalable SVG
  const masterSvg = fs.readFileSync(path.join(ROOT, 'assets/kovynoffice-logo.svg'));
  for (const size of linuxSizes) {
    const png = get(size, 'std', {});
    write(`build/icons/${size}x${size}.png`, png);
    write(`desktop/build/icons/${size}x${size}.png`, png);
  }
  write('build/icons/kovynoffice.svg', masterSvg);
  write('desktop/build/icons/kovynoffice.svg', masterSvg);

  // Main desktop app icon
  write('desktop/icon.png', get(512, 'std', {}));

  // Monochrome template tray icons (macOS/Linux)
  write('assets/tray-template.png', get(16, 'tray', { monochrome: true }));
  write('assets/tray-template@2x.png', get(32, 'tray', { monochrome: true }));
  write('desktop/build/tray-template.png', get(16, 'tray', { monochrome: true }));
  write('desktop/build/tray-template@2x.png', get(32, 'tray', { monochrome: true }));

  // Web/PWA brand icons & favicon
  write('branding/example/nodejs/public/elixir/brand/favicon.svg', masterSvg);
  write('branding/example/nodejs/public/elixir/brand/icon-192.png', get(192, 'std', {}));
  write('branding/example/nodejs/public/elixir/brand/icon-512.png', get(512, 'std', {}));
  write('branding/example/nodejs/public/elixir/brand/icon-maskable-512.png', get(512, 'mask', { maskable: true }));

  // Header & About logos in theme
  const lightMark = fs.readFileSync(path.join(ROOT, 'assets/kovynoffice-mark-light.svg'));
  const wordmarkDark = `<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<svg xmlns="http://www.w3.org/2000/svg" width="160" height="32" viewBox="0 0 160 32" role="img" aria-label="KovynOffice">
  <g transform="translate(2 2) scale(0.02734375)">
    <rect x="64" y="64" width="896" height="896" rx="208" fill="#111827"/>
    <rect x="276" y="240" width="116" height="544" rx="20" fill="#F8FAFC"/>
    <polygon points="440,512 630,240 748,240 748,278 552,512" fill="#4F46E5"/>
    <polygon points="630,240 748,240 748,278 656,388" fill="#818CF8"/>
    <polygon points="440,512 552,512 748,746 748,784 630,784" fill="#F8FAFC"/>
    <polygon points="440,512 552,512 598,567 486,567" fill="#818CF8"/>
  </g>
  <text x="36" y="21.5" fill="#F8FAFC" font-family="Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="16" font-weight="600" letter-spacing="-0.02em">KovynOffice</text>
</svg>\n`;
  const wordmarkLight = wordmarkDark.replace('#F8FAFC" font-family', '#0F172A" font-family');
  for (const p of [
    'branding/web-apps/theme/elixiroffice/assets/img/about/logo.svg',
    'branding/web-apps/theme/elixiroffice/assets/img/embed/logo.svg',
    'branding/web-apps/theme/elixiroffice/assets/img/header/dark-logo_s.svg',
    'branding/web-apps/theme/elixiroffice/assets/img/header/header-logo_s.svg',
  ]) write(p, p.includes('about') ? masterSvg : lightMark);
  write('branding/web-apps/theme/elixiroffice/assets/img/header/logo_dark.svg', Buffer.from(wordmarkDark));
  write('branding/web-apps/theme/elixiroffice/assets/img/header/logo_light.svg', Buffer.from(wordmarkLight));

  // DMG background
  const dmgPng = renderDmgBackground();
  write('build/dmg-background.png', dmgPng);
  write('desktop/build/dmg-background.png', dmgPng);
  write('tools/desktop/artwork/dmg-background.png', dmgPng);

  // Root entitlements copy
  const ent = fs.readFileSync(path.join(ROOT, 'desktop/entitlements.mac.plist'));
  write('build/entitlements.mac.plist', ent);

  console.log('Generated all KovynOffice icon assets:', {
    icoBytes: icoBuf.length,
    icnsBytes: icnsBuf.length,
    dmgBytes: dmgPng.length,
    linuxSizes,
    winSizes,
  });
}

main();
