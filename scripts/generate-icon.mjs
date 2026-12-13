/**
 * Zero-dependency generator for PixelVault's crisp Liquid-Glass + Cute-Pixel app icons.
 * Produces:
 *  - electron/icon.png  (512x512 high-res RGBA PNG)
 *  - electron/icon.ico  (Multi-size ICO: 256, 128, 64, 48, 32, 24, 16)
 *  - public/favicon.png (64x64 RGBA PNG)
 *  - public/favicon.ico (Multi-size ICO: 64, 48, 32, 16 for Edge/Chrome --app taskbar & tab)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Base 12x12 Style B cute pixel cat-ghost mascot rects: [x, y, w, h, hex]
const MASCOT_12 = [
  [2, 1, 2, 2, '#fffaf3'], [8, 1, 2, 2, '#fffaf3'],
  [3, 2, 1, 1, '#ff9eb5'], [8, 2, 1, 1, '#ff9eb5'],
  [2, 3, 8, 1, '#fffaf3'], [1, 4, 10, 5, '#fffaf3'],
  [2, 9, 8, 1, '#ece6dc'],
  [2, 10, 2, 1, '#dcd4c8'], [5, 10, 2, 1, '#dcd4c8'], [8, 10, 2, 1, '#dcd4c8'],
  [3, 5, 1, 2, '#1c1f26'], [8, 5, 1, 2, '#1c1f26'],
  [3, 5, 1, 1, '#6ee7b7'], [8, 5, 1, 1, '#6ee7b7'],
  [2, 7, 1, 1, '#ff9eb5'], [9, 7, 1, 1, '#ff9eb5'],
  [5, 7, 2, 1, '#52525b']
];

// Build a 16x16 pixel-art scene: outlined cat-ghost mascot + golden vault padlock + sparkles
function buildSceneGrid16() {
  const grid = Array.from({ length: 16 }, () => Array(16).fill(null));
  const set = (x, y, hex) => {
    if (x >= 0 && x < 16 && y >= 0 && y < 16) grid[y][x] = hex;
  };

  // 1. Rasterize mascot shifted to (x+0, y+1) => body occupies x=1..10, y=2..11
  const mascotMask = Array.from({ length: 16 }, () => Array(16).fill(false));
  const mascotColors = Array.from({ length: 16 }, () => Array(16).fill(null));
  for (const [rx, ry, rw, rh, hex] of MASCOT_12) {
    for (let y = ry + 1; y < ry + 1 + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (x >= 0 && x < 16 && y >= 0 && y < 16) {
          mascotMask[y][x] = true;
          mascotColors[y][x] = hex;
        }
      }
    }
  }

  // Soft 1-cell deep twilight outline around mascot for crisp silhouette
  const OUTLINE = '#161926';
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (mascotMask[y][x]) continue;
      const touches =
        (x > 0 && mascotMask[y][x - 1]) ||
        (x < 15 && mascotMask[y][x + 1]) ||
        (y > 0 && mascotMask[y - 1][x]) ||
        (y < 15 && mascotMask[y + 1][x]);
      if (touches) set(x, y, OUTLINE);
    }
  }
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (mascotColors[y][x]) set(x, y, mascotColors[y][x]);
    }
  }

  // 2. Cute pixel sparkles (top-right mint cross + tiny sakura dot)
  set(13, 1, '#a7f3d0');
  set(12, 2, '#a7f3d0');
  set(13, 2, '#ffffff');
  set(14, 2, '#a7f3d0');
  set(13, 3, '#a7f3d0');

  set(14, 5, '#fbcfe8');
  set(2, 14, '#fde68a');

  // 3. Golden pixel vault padlock badge (bottom-right, x=9..15, y=9..15)
  const LOCK_OUT = '#1a1625';
  const LOCK_SHACKLE_HI = '#fef08a';
  const LOCK_SHACKLE = '#fcd34d';
  const LOCK_TOP = '#fde68a';
  const LOCK_MID = '#fbbf24';
  const LOCK_BOT = '#f59e0b';
  const LOCK_KEYHOLE = '#1f1b2e';

  // Shackle outline + gold arch
  set(11, 8, LOCK_OUT); set(12, 8, LOCK_OUT); set(13, 8, LOCK_OUT);
  set(10, 9, LOCK_OUT); set(11, 9, LOCK_SHACKLE_HI); set(12, 9, LOCK_SHACKLE_HI); set(13, 9, LOCK_SHACKLE_HI); set(14, 9, LOCK_OUT);
  set(10, 10, LOCK_OUT); set(11, 10, LOCK_SHACKLE); set(12, 10, LOCK_OUT); set(13, 10, LOCK_SHACKLE); set(14, 10, LOCK_OUT);

  // Lock body (cols 10..14 inside outline cols 9 & 15, rows 11..14)
  set(9, 11, LOCK_OUT); set(15, 11, LOCK_OUT);
  for (let x = 10; x <= 14; x++) set(x, 11, LOCK_TOP);

  set(9, 12, LOCK_OUT); set(15, 12, LOCK_OUT);
  set(10, 12, LOCK_MID); set(11, 12, LOCK_MID); set(12, 12, LOCK_KEYHOLE); set(13, 12, LOCK_MID); set(14, 12, LOCK_MID);

  set(9, 13, LOCK_OUT); set(15, 13, LOCK_OUT);
  set(10, 13, LOCK_BOT); set(11, 13, LOCK_BOT); set(12, 13, LOCK_KEYHOLE); set(13, 13, LOCK_BOT); set(14, 13, LOCK_BOT);

  set(9, 14, LOCK_OUT); set(15, 14, LOCK_OUT);
  for (let x = 10; x <= 14; x++) set(x, 14, '#d97706');

  for (let x = 10; x <= 14; x++) set(x, 15, LOCK_OUT);

  return grid;
}

const SCENE_16 = buildSceneGrid16();

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Continuous superellipse normalized radius: <= 1 inside squircle
function squircleDist(u, v, cx, cy, r, power = 4.6) {
  const dx = Math.abs(u - cx) / r;
  const dy = Math.abs(v - cy) / r;
  return Math.pow(Math.pow(dx, power) + Math.pow(dy, power), 1 / power);
}

// Blend src (r,g,b,a in 0..1) over dst (r,g,b,a in 0..1) using Porter-Duff over
function blendOver(dr, dg, db, da, sr, sg, sb, sa) {
  const outA = sa + da * (1 - sa);
  if (outA <= 1e-6) return [0, 0, 0, 0];
  const r = (sr * sa + dr * da * (1 - sa)) / outA;
  const g = (sg * sa + dg * da * (1 - sa)) / outA;
  const b = (sb * sa + db * da * (1 - sa)) / outA;
  return [r, g, b, outA];
}

function sampleBackground(u, v, isTiny) {
  // 1. Soft drop shadow underneath squircle (omitted for tiny 16px so tile fills frame nicely)
  let r = 0, g = 0, b = 0, a = 0;
  const tileR = isTiny ? 0.48 : 0.445;
  const tileCy = isTiny ? 0.5 : 0.488;

  if (!isTiny) {
    const sd = squircleDist(u, v, 0.5, 0.525, tileR + 0.005, 4.6);
    if (sd < 1.13) {
      const shAlpha = (1 - smoothstep(0.95, 1.13, sd)) * 0.28;
      [r, g, b, a] = blendOver(r, g, b, a, 16, 18, 34, shAlpha);
    }
  }

  // 2. Main liquid-glass squircle tile
  const d = squircleDist(u, v, 0.5, tileCy, tileR, 4.6);
  if (d <= 1.0) {
    // Rich twilight glass base gradient
    const diag = clamp((u * 0.85 + v * 1.15) * 0.55, 0, 1);
    let tr = 42 - 16 * diag;
    let tg = 45 - 17 * diag;
    let tb = 68 - 22 * diag;

    // Pastel macaron aurora orbs embedded in the glass (Style B signature palette)
    const orbPeach = Math.max(0, 1 - Math.hypot((u - 0.18) / 0.58, (v - 0.16) / 0.56));
    const p2 = orbPeach * orbPeach;
    tr += p2 * 118;
    tg += p2 * 56;
    tb += p2 * 76;

    const orbMint = Math.max(0, 1 - Math.hypot((u - 0.84) / 0.60, (v - 0.86) / 0.56));
    const m2 = orbMint * orbMint;
    tr += m2 * 24;
    tg += m2 * 102;
    tb += m2 * 84;

    const orbSky = Math.max(0, 1 - Math.hypot((u - 0.84) / 0.52, (v - 0.20) / 0.50));
    const s2 = orbSky * orbSky;
    tr += s2 * 54;
    tg += s2 * 64;
    tb += s2 * 112;

    // Subtle internal liquid-glass curved top sheen
    const sheenDist = Math.hypot((u - 0.5) / 0.72, (v + 0.12) / 0.58);
    if (sheenDist < 1.0) {
      const sheen = (1 - smoothstep(0.55, 1.0, sheenDist)) * 0.16 * (1 - smoothstep(0.05, 0.52, v));
      tr = tr + (255 - tr) * sheen;
      tg = tg + (255 - tg) * sheen;
      tb = tb + (255 - tb) * sheen;
    }

    // Subtle crisp dot-matrix pixel grid inside the glass (for larger icons)
    if (!isTiny) {
      const gx = (u * 16) % 1;
      const gy = (v * 16) % 1;
      if (gx < 0.08 || gy < 0.08) {
        tr += 6;
        tg += 7;
        tb += 10;
      }
    }

    // Luminous translucent glass rim (top-left bright white-pink, bottom-right soft mint)
    if (d > 0.925) {
      const rimT = smoothstep(0.925, 0.985, d);
      const topLeftWeight = clamp(1.15 - (u + v) * 0.75, 0, 1);
      const rimR = 175 + 80 * topLeftWeight;
      const rimG = 238 + 17 * topLeftWeight;
      const rimB = 228 + 27 * topLeftWeight;
      const rimStrength = (0.18 + 0.34 * topLeftWeight) * rimT;
      tr = tr + (rimR - tr) * rimStrength;
      tg = tg + (rimG - tg) * rimStrength;
      tb = tb + (rimB - tb) * rimStrength;
    }

    // Outer 1px hairline dark frame so white desktop wallpapers still show crisp edges
    if (d > 0.982) {
      const edgeT = smoothstep(0.982, 1.0, d) * 0.42;
      tr *= 1 - edgeT;
      tg *= 1 - edgeT;
      tb *= 1 - edgeT;
    }

    [r, g, b, a] = blendOver(r, g, b, a, clamp(tr, 0, 255), clamp(tg, 0, 255), clamp(tb, 0, 255), 1.0);
  }

  return [r, g, b, a];
}

function renderIconPixels(size) {
  const buf = Buffer.alloc(size * size * 4);
  const isTiny = size <= 24;
  const ss = size >= 64 ? 4 : 4; // 4x4 MSAA for silky smooth squircle edges at every size

  // 1. Render anti-aliased liquid-glass background
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0, accG = 0, accB = 0, accA = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const [sr, sg, sb, sa] = sampleBackground(u, v, isTiny);
          accR += sr * sa;
          accG += sg * sa;
          accB += sb * sa;
          accA += sa;
        }
      }
      const n = ss * ss;
      const finalA = accA / n;
      const idx = (y * size + x) * 4;
      if (finalA > 1e-4) {
        buf[idx] = Math.round(clamp(accR / accA, 0, 255));
        buf[idx + 1] = Math.round(clamp(accG / accA, 0, 255));
        buf[idx + 2] = Math.round(clamp(accB / accA, 0, 255));
        buf[idx + 3] = Math.round(clamp(finalA * 255, 0, 255));
      }
    }
  }

  // Helper to paint an exact pixel rectangle with optional soft drop shadow
  const paintRect = (px0, py0, pw, ph, rgb, alpha = 1) => {
    for (let py = py0; py < py0 + ph; py++) {
      for (let px = px0; px < px0 + pw; px++) {
        if (px < 0 || px >= size || py < 0 || py >= size) continue;
        const idx = (py * size + px) * 4;
        if (alpha >= 0.999) {
          buf[idx] = rgb[0];
          buf[idx + 1] = rgb[1];
          buf[idx + 2] = rgb[2];
          buf[idx + 3] = 255;
        } else {
          const da = buf[idx + 3] / 255;
          const [or, og, ob, oa] = blendOver(buf[idx], buf[idx + 1], buf[idx + 2], da, rgb[0], rgb[1], rgb[2], alpha);
          buf[idx] = Math.round(or);
          buf[idx + 1] = Math.round(og);
          buf[idx + 2] = Math.round(ob);
          buf[idx + 3] = Math.round(oa * 255);
        }
      }
    }
  };

  // 2. Layer crisp pixel art on top (integer cell size -> 100% razor-sharp pixels)
  if (size <= 32) {
    // Crisp high-readability mascot + mini golden lock for 16/24/32px taskbar & tab icons
    const cell = size >= 32 ? 2 : 1;
    const total = cell * 12;
    const ox = Math.floor((size - total) / 2) - (size >= 32 ? 1 : 0);
    const oy = Math.floor((size - total) / 2);
    for (const [rx, ry, rw, rh, hex] of MASCOT_12) {
      paintRect(ox + rx * cell, oy + ry * cell, rw * cell, rh * cell, hexToRgb(hex), 1);
    }
    // Crisp golden vault lock badge at bottom-right
    const bW = size >= 32 ? 7 : size >= 24 ? 5 : 4;
    const bH = size >= 32 ? 6 : size >= 24 ? 4 : 3;
    const bx = size - bW - (size >= 32 ? 3 : 2);
    const by = size - bH - (size >= 32 ? 3 : 2);
    // Shackle
    const shW = Math.max(2, bW - 2);
    paintRect(bx + 1, by - 2, shW, 2, [254, 240, 138], 1);
    // Dark outline + gold body
    paintRect(bx - 1, by - 1, bW + 2, bH + 2, [22, 24, 38], 0.95);
    paintRect(bx, by, bW, bH, [251, 191, 36], 1);
    paintRect(bx, by, bW, Math.max(1, Math.floor(bH / 3)), [253, 230, 138], 1);
    if (size >= 32) {
      paintRect(bx + Math.floor(bW / 2), by + 2, 1, 3, [31, 27, 46], 1);
    }
    return buf;
  }

  // Full 16x16 outlined mascot + golden vault padlock + sparkles (for 48, 64, 128, 256, 512)
  const cell = Math.max(1, Math.floor((size * 0.76) / 16));
  const total = cell * 16;
  const ox = Math.floor((size - total) / 2);
  const oy = Math.floor((size - total) / 2) - Math.round(size * 0.008);

  // Subtle crisp pixel drop-shadow offset (+1/2 cell down)
  const shOff = Math.max(1, Math.round(cell * 0.35));
  for (let gy = 0; gy < 16; gy++) {
    for (let gx = 0; gx < 16; gx++) {
      if (!SCENE_16[gy][gx]) continue;
      paintRect(ox + gx * cell, oy + gy * cell + shOff, cell, cell, [12, 14, 26], 0.28);
    }
  }

  // Main pixel cells
  for (let gy = 0; gy < 16; gy++) {
    for (let gx = 0; gx < 16; gx++) {
      const hex = SCENE_16[gy][gx];
      if (!hex) continue;
      paintRect(ox + gx * cell, oy + gy * cell, cell, cell, hexToRgb(hex), 1);
    }
  }

  return buf;
}

// CRC32 for PNG chunks
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function encodeIco(pngBuffersWithSizes) {
  const count = pngBuffersWithSizes.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of pngBuffersWithSizes) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirEntries, ...pngBuffersWithSizes.map((x) => x.png)]);
}

async function main() {
  const png512 = encodePng(512, 512, renderIconPixels(512));
  const png256 = encodePng(256, 256, renderIconPixels(256));
  const png128 = encodePng(128, 128, renderIconPixels(128));
  const png64 = encodePng(64, 64, renderIconPixels(64));
  const png48 = encodePng(48, 48, renderIconPixels(48));
  const png32 = encodePng(32, 32, renderIconPixels(32));
  const png24 = encodePng(24, 24, renderIconPixels(24));
  const png16 = encodePng(16, 16, renderIconPixels(16));

  const appIco = encodeIco([
    { size: 256, png: png256 },
    { size: 128, png: png128 },
    { size: 64, png: png64 },
    { size: 48, png: png48 },
    { size: 32, png: png32 },
    { size: 24, png: png24 },
    { size: 16, png: png16 }
  ]);

  const favIco = encodeIco([
    { size: 64, png: png64 },
    { size: 48, png: png48 },
    { size: 32, png: png32 },
    { size: 16, png: png16 }
  ]);

  await fs.mkdir(path.join(ROOT, 'electron'), { recursive: true });
  await fs.mkdir(path.join(ROOT, 'public'), { recursive: true });
  await fs.writeFile(path.join(ROOT, 'electron', 'icon.png'), png512);
  await fs.writeFile(path.join(ROOT, 'electron', 'icon.ico'), appIco);
  await fs.writeFile(path.join(ROOT, 'public', 'favicon.png'), png64);
  await fs.writeFile(path.join(ROOT, 'public', 'favicon.ico'), favIco);
  console.log('Generated electron/icon.png (512px), electron/icon.ico (7 sizes), public/favicon.png (64px), public/favicon.ico');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
