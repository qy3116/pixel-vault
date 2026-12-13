/**
 * PixelVault V2.0 Pure-Offline Interactive Engine (Zero External Dependencies)
 * Modules:
 *   - PVSound: ZzFX-inspired pure Web Audio API 8-bit micro-SFX synth (0 audio files)
 *   - PVConfetti: Full-viewport pixel square particle confetti burst engine
 *   - PVPetFx: Unclipped fixed-overlay pet hearts & speech bubble renderer (never clipped by scroll containers!)
 *   - PVTotp: RFC-6238 pure-JS SHA-1 / HMAC-SHA1 / Base32 TOTP + ISO-18004 scannable QR SVG encoder + BarcodeDetector scanner
 *   - PVAudit: Offline password strength, reuse detection, 2-year Google keep-alive tracker, rarity tiers & 365-day analytics
 */
(function (global) {
  'use strict';

  /* ==========================================================================
     1. PVSound — Pure Web Audio 8-bit Micro-SFX Synth (ZzFX Philosophy)
     ========================================================================== */
  let audioCtx = null;
  let soundEnabled = true;

  function ensureAudio() {
    if (!soundEnabled) return null;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSeq(notes) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < notes.length; i++) {
      const [freq, delay, dur, type, vol, slide] = notes[i];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);
      if (slide) osc.frequency.exponentialRampToValueAtTime(slide, now + delay + dur);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(vol || 0.05, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    }
  }

  const PVSound = {
    setEnabled(flag) { soundEnabled = Boolean(flag); },
    isEnabled() { return soundEnabled; },
    checkin() {
      playSeq([
        [523.25, 0.00, 0.08, 'triangle', 0.075],
        [659.25, 0.055, 0.08, 'triangle', 0.075],
        [783.99, 0.11, 0.09, 'triangle', 0.075],
        [1046.5, 0.165, 0.18, 'sine', 0.085]
      ]);
    },
    fail() {
      playSeq([
        [295, 0.00, 0.09, 'sawtooth', 0.04, 220],
        [210, 0.09, 0.15, 'sawtooth', 0.04, 145]
      ]);
    },
    pet() {
      playSeq([
        [660, 0.00, 0.065, 'sine', 0.065, 920],
        [920, 0.065, 0.095, 'triangle', 0.06, 1240]
      ]);
    },
    click() {
      playSeq([[760, 0.00, 0.032, 'triangle', 0.042, 540]]);
    },
    copy() {
      playSeq([
        [820, 0.00, 0.038, 'square', 0.026],
        [1180, 0.042, 0.055, 'triangle', 0.046]
      ]);
    },
    holo() {
      playSeq([
        [440, 0.00, 0.09, 'sine', 0.048, 660],
        [660, 0.065, 0.11, 'triangle', 0.048, 990],
        [990, 0.13, 0.17, 'sine', 0.052, 1320]
      ]);
    },
    unlock() {
      playSeq([
        [440, 0.00, 0.07, 'triangle', 0.06],
        [554.37, 0.06, 0.07, 'triangle', 0.06],
        [659.25, 0.12, 0.08, 'triangle', 0.065],
        [880, 0.18, 0.16, 'sine', 0.07]
      ]);
    },
    wipe() {
      playSeq([[580, 0.00, 0.09, 'sine', 0.045, 280]]);
    }
  };

  /* ==========================================================================
     2. PVConfetti — Unclipped Viewport Pixel Confetti Burst
     ========================================================================== */
  let particles = [];
  let confettiRaf = null;

  function getConfettiCanvas() {
    return document.getElementById('confettiCanvas');
  }

  function burstConfetti(originEl, isFail) {
    const canvas = getConfettiCanvas();
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const rect = originEl
      ? originEl.getBoundingClientRect()
      : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const palette = isFail
      ? ['#fb7185', '#f43f5e', '#fda4af', '#fbbf24']
      : ['#34d399', '#6ee7b7', '#38bdf8', '#f472b6', '#facc15', '#a78bfa'];

    for (let i = 0; i < 36; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
      const speed = 2.8 + Math.random() * 5.6;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.6,
        size: [4, 6, 7][Math.floor(Math.random() * 3)],
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1,
        decay: 0.015 + Math.random() * 0.014,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.24
      });
    }
    if (!confettiRaf) tickConfetti();
  }

  function tickConfetti() {
    const canvas = getConfettiCanvas();
    if (!canvas) { confettiRaf = null; return; }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles = particles.filter((p) => p.life > 0);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life -= p.decay;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    }
    if (particles.length) {
      confettiRaf = requestAnimationFrame(tickConfetti);
    } else {
      confettiRaf = null;
    }
  }

  /* ==========================================================================
     3. PVPetFx — Unclipped Floating Hearts & Speech Bubble Overlay
        Anchored to #petFxLayer (viewport-fixed) so .detail-pane overflow NEVER clips it!
     ========================================================================== */
  let activeSpeechEl = null;
  let speechTimer = null;

  function spawnPetReaction(anchorEl, quoteText) {
    const layer = document.getElementById('petFxLayer');
    if (!layer || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const topY = rect.top;

    // 3 floating pixel hearts / sparkles with slight horizontal spread
    const symbols = ['♥', '✦', '♥'];
    const colors = ['#f43f5e', '#34d399', '#fb7185'];
    symbols.forEach((sym, i) => {
      const el = document.createElement('span');
      el.className = 'pet-fx-heart font-pixel';
      el.textContent = sym;
      const dx = (i - 1) * 16 + (Math.random() - 0.5) * 8;
      el.style.left = `${Math.round(cx + dx)}px`;
      el.style.top = `${Math.max(18, Math.round(topY - 2))}px`;
      el.style.color = colors[i];
      el.style.animationDelay = `${i * 70}ms`;
      layer.appendChild(el);
      setTimeout(() => { if (el.parentNode) el.remove(); }, 1100);
    });

    // Floating speech bubble clamped cleanly inside viewport (never clipped at top or sides)
    if (activeSpeechEl && activeSpeechEl.parentNode) activeSpeechEl.remove();
    clearTimeout(speechTimer);

    const bubble = document.createElement('div');
    bubble.className = 'pet-fx-speech liquid-glass';
    bubble.textContent = quoteText;
    // Place offscreen first to measure exact width/height
    bubble.style.visibility = 'hidden';
    bubble.style.left = '0px';
    bubble.style.top = '0px';
    layer.appendChild(bubble);

    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    const pad = 12;
    let left = Math.round(cx - bw / 2);
    left = Math.max(pad, Math.min(window.innerWidth - bw - pad, left));

    let top = Math.round(topY - bh - 12);
    let flippedDown = false;
    if (top < pad) {
      // If anchor is very close to top of window, display cleanly below the avatar
      top = Math.round(rect.bottom + 10);
      flippedDown = true;
    }
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
    bubble.classList.toggle('below', flippedDown);
    bubble.style.visibility = 'visible';

    activeSpeechEl = bubble;
    speechTimer = setTimeout(() => {
      if (bubble.parentNode) {
        bubble.classList.add('fade-out');
        setTimeout(() => { if (bubble.parentNode) bubble.remove(); }, 220);
      }
    }, 2400);
  }

  /* ==========================================================================
     4. PVTotp — Pure-JS RFC-6238 TOTP + Real ISO-18004 QR Code SVG Encoder
     ========================================================================== */
  function extractSecret(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m = s.match(/[?&]secret=([^&#]+)/i);
    let candidate = s;
    if (m) {
      try { candidate = decodeURIComponent(m[1]); } catch (_) { candidate = m[1]; }
    }
    return candidate.toUpperCase().replace(/[^A-Z2-7]/g, '').slice(0, 128);
  }

  function base32Decode(input) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const clean = extractSecret(input);
    let bits = 0;
    let value = 0;
    const out = [];
    for (let i = 0; i < clean.length; i++) {
      const idx = alphabet.indexOf(clean[i]);
      if (idx === -1) continue;
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        out.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return new Uint8Array(out);
  }

  function sha1Bytes(msg) {
    const ml = msg.length;
    const withOne = ml + 1;
    const padLen = (64 - ((withOne + 8) % 64)) % 64;
    const total = withOne + padLen + 8;
    const buf = new Uint8Array(total);
    buf.set(msg);
    buf[ml] = 0x80;
    const bitLen = ml * 8;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(total - 4, bitLen >>> 0, false);

    let h0 = 0x67452301;
    let h1 = 0xefcdab89;
    let h2 = 0x98badcfe;
    let h3 = 0x10325476;
    let h4 = 0xc3d2e1f0;
    const w = new Uint32Array(80);
    const rotl = (n, s) => ((n << s) | (n >>> (32 - s))) >>> 0;

    for (let i = 0; i < total; i += 64) {
      for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4, false);
      for (let j = 16; j < 80; j++) w[j] = rotl(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
      let a = h0, b = h1, c = h2, d = h3, e = h4;
      for (let j = 0; j < 80; j++) {
        let f, k;
        if (j < 20) { f = (b & c) | ((~b) & d); k = 0x5a827999; }
        else if (j < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (j < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = b ^ c ^ d; k = 0xca62c1d6; }
        const temp = (rotl(a, 5) + f + e + k + w[j]) >>> 0;
        e = d; d = c; c = rotl(b, 30); b = a; a = temp;
      }
      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
    }
    const out = new Uint8Array(20);
    const odv = new DataView(out.buffer);
    odv.setUint32(0, h0, false);
    odv.setUint32(4, h1, false);
    odv.setUint32(8, h2, false);
    odv.setUint32(12, h3, false);
    odv.setUint32(16, h4, false);
    return out;
  }

  function hmacSha1(keyBytes, dataBytes) {
    const key = keyBytes.length > 64 ? sha1Bytes(keyBytes) : keyBytes;
    const ipad = new Uint8Array(64 + dataBytes.length);
    const opad = new Uint8Array(64 + 20);
    for (let i = 0; i < 64; i++) {
      const kb = i < key.length ? key[i] : 0;
      ipad[i] = kb ^ 0x36;
      opad[i] = kb ^ 0x5c;
    }
    ipad.set(dataBytes, 64);
    opad.set(sha1Bytes(ipad), 64);
    return sha1Bytes(opad);
  }

  function computeTotpAtStep(key, step) {
    const counter = new Uint8Array(8);
    const dv = new DataView(counter.buffer);
    dv.setUint32(0, Math.floor(step / 0x100000000), false);
    dv.setUint32(4, step >>> 0, false);
    const hash = hmacSha1(key, counter);
    const offset = hash[hash.length - 1] & 0x0f;
    const bin =
      ((hash[offset] & 0x7f) << 24) |
      ((hash[offset + 1] & 0xff) << 16) |
      ((hash[offset + 2] & 0xff) << 8) |
      (hash[offset + 3] & 0xff);
    return String(bin % 1000000).padStart(6, '0');
  }

  function generateTotp(secret, nowMs) {
    const key = base32Decode(secret);
    if (!key.length) {
      return { code: '', formatted: '--- ---', nextCode: '', nextFormatted: '--- ---', remaining: 30, step: 0 };
    }
    const epoch = Math.floor((nowMs != null ? nowMs : Date.now()) / 1000);
    const step = Math.floor(epoch / 30);
    const remaining = 30 - (epoch % 30);
    const code = computeTotpAtStep(key, step);
    const nextCode = computeTotpAtStep(key, step + 1);
    return {
      code,
      formatted: `${code.slice(0, 3)} ${code.slice(3)}`,
      nextCode,
      nextFormatted: `${nextCode.slice(0, 3)} ${nextCode.slice(3)}`,
      remaining,
      step
    };
  }

  function buildOtpAuthUri(acc) {
    const sec = extractSecret(acc && acc.totpSecret);
    if (!sec) return '';
    const label = encodeURIComponent(`Google:${(acc && (acc.email || acc.alias)) || 'account'}`);
    return `otpauth://totp/${label}?secret=${sec}&issuer=Google`;
  }

  /* Compact Pure-JS ISO-18004 QR Code Encoder (Byte Mode, ECC Level L, Versions 1..25)
     Generates 100% genuine scannable QR codes compatible with Google Authenticator (single & batch migration)! */
  const QR_VER_L = [
    null,
    // [totalDataCodewords, ecPerBlock, blocksG1, dataG1, blocksG2, dataG2, alignCoords]
    [19, 7, 1, 19, 0, 0, []],
    [34, 10, 1, 34, 0, 0, [6, 18]],
    [55, 15, 1, 55, 0, 0, [6, 22]],
    [80, 20, 1, 80, 0, 0, [6, 26]],
    [108, 26, 1, 108, 0, 0, [6, 30]],
    [136, 18, 2, 68, 0, 0, [6, 34]],
    [156, 20, 2, 78, 0, 0, [6, 22, 38]],
    [194, 24, 2, 97, 0, 0, [6, 24, 42]],
    [232, 30, 2, 116, 0, 0, [6, 26, 46]],
    [274, 18, 2, 68, 2, 69, [6, 28, 50]],
    [324, 20, 4, 81, 0, 0, [6, 30, 54]],
    [370, 24, 2, 92, 2, 93, [6, 32, 58]],
    [428, 26, 4, 107, 0, 0, [6, 34, 62]],
    [461, 30, 3, 115, 1, 116, [6, 26, 46, 66]],
    [523, 22, 5, 87, 1, 88, [6, 26, 48, 70]],
    [589, 24, 5, 98, 1, 99, [6, 26, 50, 74]],
    [647, 28, 1, 107, 5, 108, [6, 30, 54, 78]],
    [721, 30, 5, 120, 1, 121, [6, 30, 56, 82]],
    [795, 28, 3, 113, 4, 114, [6, 30, 58, 86]],
    [861, 28, 3, 107, 5, 108, [6, 34, 62, 90]],
    [932, 28, 4, 116, 4, 117, [6, 28, 50, 72, 94]],
    [1006, 28, 2, 111, 7, 112, [6, 26, 50, 74, 98]],
    [1094, 30, 4, 121, 5, 122, [6, 30, 54, 78, 102]],
    [1174, 30, 6, 117, 4, 118, [6, 28, 54, 80, 106]],
    [1276, 26, 8, 106, 4, 107, [6, 32, 58, 84, 110]]
  ];

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGf() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsEncode(data, ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    const rem = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const coef = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecCount - 1] = 0;
      if (coef !== 0) {
        for (let j = 0; j < ecCount; j++) {
          rem[j] ^= gfMul(poly[j + 1], coef);
        }
      }
    }
    return rem;
  }

  function encodeQrMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    let ver = 1;
    const maxVer = QR_VER_L.length - 1;
    while (ver <= maxVer) {
      const countBits = ver <= 9 ? 8 : 16;
      const capBytes = QR_VER_L[ver][0] - Math.ceil((4 + countBits) / 8);
      if (bytes.length <= capBytes) break;
      ver++;
    }
    if (ver > maxVer) return null;

    const spec = QR_VER_L[ver];
    const [totalData, ecPerBlock, b1, d1, b2, d2, align] = spec;
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    const maxBits = totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    const pads = [0xec, 0x11];
    for (let p = 0; codewords.length < totalData; p++) codewords.push(pads[p & 1]);

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < b1; i++) {
      const blk = codewords.slice(offset, offset + d1);
      offset += d1;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }
    for (let i = 0; i < b2; i++) {
      const blk = codewords.slice(offset, offset + d2);
      offset += d2;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }
    const finalBytes = [];
    const maxDataLen = Math.max(d1, d2);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) finalBytes.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) finalBytes.push(ecBlocks[b][i]);
    }

    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    const setFunc = (r, c, dark) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mat[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    // Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const in7 = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = in7 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, dark);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, (i & 1) === 0);
      setFunc(i, 6, (i & 1) === 0);
    }

    // Alignment patterns
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        const cr = align[i];
        const cc = align[j];
        if ((cr <= 8 && cc <= 8) || (cr <= 8 && cc >= size - 9) || (cr >= size - 9 && cc <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist === 0 || dist === 2);
          }
        }
      }
    }

    // Reserve format areas + dark module
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        setFunc(8, i, false);
        setFunc(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      setFunc(size - 1 - i, 8, false);
    }
    setFunc(size - 8, 8, true);

    // Version info for ver >= 7
    if (ver >= 7) {
      let vRem = ver;
      for (let i = 0; i < 12; i++) vRem = (vRem << 1) ^ ((vRem >>> 11) * 0x1f25);
      const vBits = (ver << 12) | vRem;
      for (let i = 0; i < 18; i++) {
        const dark = ((vBits >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    // Place data bits (zigzag) + mask 0 ((r + c) % 2 === 0)
    const allBits = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let b = 7; b >= 0; b--) allBits.push((finalBytes[i] >>> b) & 1);
    }
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[row][c]) {
            const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            const masked = ((row + c) & 1) === 0 ? (bit ^ 1) : bit;
            mat[row][c] = masked;
          }
        }
      }
      upward = !upward;
    }

    // Write Format Info for Level L (01) + Mask 0 (000) -> 5-bit data = 0b01000
    const fmtData = (0b01 << 3) | 0;
    let rem = fmtData;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const fmtBits = ((fmtData << 10) | rem) ^ 0x5412;
    const fmtAt = (idx) => ((fmtBits >>> idx) & 1) === 1;
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = fmtAt(14 - i);
      mat[coords1[i][0]][coords1[i][1]] = bit ? 1 : 0;
    }
    for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = fmtAt(i) ? 1 : 0;
    for (let i = 0; i < 7; i++) mat[size - 7 + i][8] = fmtAt(14 - i) ? 1 : 0;

    return mat;
  }

  function renderQrSvg(text, pxSize) {
    const mat = encodeQrMatrix(text);
    const dim = pxSize || 120;
    if (!mat) return '';
    const n = mat.length;
    const quiet = n >= 53 ? 4 : 2;
    const vb = n + quiet * 2;
    const rects = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#18181b"/>`);
        }
      }
    }
    return `<svg width="${dim}" height="${dim}" viewBox="0 0 ${vb} ${vb}" shape-rendering="crispEdges" style="background:#ffffff;border-radius:0.65rem;border:1px solid rgba(28,25,23,0.12);display:block;">${rects.join('')}</svg>`;
  }

  function encodeBase64Bytes(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    if (typeof btoa === 'function') {
      let bin = '';
      for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
      return btoa(bin);
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let out = '';
    for (let i = 0; i < arr.length; i += 3) {
      const a = arr[i];
      const b = i + 1 < arr.length ? arr[i + 1] : 0;
      const c = i + 2 < arr.length ? arr[i + 2] : 0;
      const tri = (a << 16) | (b << 8) | c;
      out += chars[(tri >>> 18) & 63];
      out += chars[(tri >>> 12) & 63];
      out += i + 1 < arr.length ? chars[(tri >>> 6) & 63] : '=';
      out += i + 2 < arr.length ? chars[tri & 63] : '=';
    }
    return out;
  }

  function writePbVarint(out, val) {
    let v = val >>> 0;
    while (v >= 0x80) {
      out.push((v & 0x7f) | 0x80);
      v >>>= 7;
    }
    out.push(v);
  }

  function writePbBytesField(out, fieldNum, bytes) {
    writePbVarint(out, (fieldNum << 3) | 2);
    writePbVarint(out, bytes.length);
    for (let i = 0; i < bytes.length; i++) out.push(bytes[i]);
  }

  function writePbIntField(out, fieldNum, val) {
    writePbVarint(out, (fieldNum << 3) | 0);
    writePbVarint(out, val);
  }

  function buildOtpMigrationUris(accounts, maxPerBatch) {
    const valid = (Array.isArray(accounts) ? accounts : [])
      .map((acc) => {
        const secret = extractSecret(acc && acc.totpSecret);
        if (secret.length < 8) return null;
        const secretBytes = base32Decode(secret);
        if (!secretBytes.length) return null;
        return {
          id: acc.id || '',
          alias: String(acc.alias || '').trim(),
          email: String(acc.email || '').trim(),
          issuer: String(acc.issuer || 'Google').trim() || 'Google',
          secret,
          secretBytes
        };
      })
      .filter(Boolean);

    if (!valid.length) return [];
    const perBatch = Math.max(1, Math.min(10, Number(maxPerBatch) || 5));
    const chunks = [];
    for (let i = 0; i < valid.length; i += perBatch) {
      chunks.push(valid.slice(i, i + perBatch));
    }

    let batchId = Date.now() & 0x7fffffff;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const r = new Uint32Array(1);
      crypto.getRandomValues(r);
      batchId = (r[0] & 0x7fffffff) || 1;
    }

    const te = new TextEncoder();
    const batchSize = chunks.length;
    return chunks.map((chunk, batchIndex) => {
      const payload = [];
      for (let i = 0; i < chunk.length; i++) {
        const it = chunk[i];
        const otp = [];
        writePbBytesField(otp, 1, it.secretBytes);
        writePbBytesField(otp, 2, te.encode(it.email || it.alias || 'account'));
        writePbBytesField(otp, 3, te.encode(it.issuer));
        writePbIntField(otp, 4, 1); // ALGORITHM_SHA1
        writePbIntField(otp, 5, 1); // DIGIT_COUNT_SIX
        writePbIntField(otp, 6, 2); // OTP_TYPE_TOTP
        writePbBytesField(payload, 1, otp);
      }
      writePbIntField(payload, 2, 1); // version = 1
      writePbIntField(payload, 3, batchSize);
      writePbIntField(payload, 4, batchIndex);
      writePbIntField(payload, 5, batchId);

      const b64 = encodeBase64Bytes(new Uint8Array(payload));
      const uri = `otpauth-migration://offline?data=${encodeURIComponent(b64)}`;
      return {
        batchIndex,
        batchSize,
        batchId,
        uri,
        accounts: chunk
      };
    });
  }

  function base32Encode(bytes) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    let bits = 0;
    let value = 0;
    let out = '';
    for (let i = 0; i < arr.length; i++) {
      value = (value << 8) | arr[i];
      bits += 8;
      while (bits >= 5) {
        out += alphabet[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
      value &= (1 << bits) - 1;
    }
    if (bits > 0) {
      out += alphabet[(value << (5 - bits)) & 31];
    }
    return out;
  }

  function decodeBase64Bytes(rawB64) {
    let clean = String(rawB64 || '').trim().replace(/ /g, '+').replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/=]/g, '');
    if (!clean) return new Uint8Array(0);
    while (clean.length % 4 !== 0) clean += '=';
    if (typeof atob === 'function') {
      const bin = atob(clean);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const out = [];
    let bits = 0;
    let val = 0;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === '=') break;
      const idx = chars.indexOf(ch);
      if (idx === -1) continue;
      val = (val << 6) | idx;
      bits += 6;
      if (bits >= 8) {
        out.push((val >>> (bits - 8)) & 0xff);
        bits -= 8;
        val &= (1 << bits) - 1;
      }
    }
    return new Uint8Array(out);
  }

  function readPbVarint(buf, pos) {
    let low = 0;
    let high = 0;
    let shift = 0;
    let count = 0;
    while (pos < buf.length && count < 10) {
      const b = buf[pos++];
      const chunk = b & 0x7f;
      if (shift < 28) {
        low |= chunk << shift;
      } else if (shift === 28) {
        low |= (chunk & 0x0f) << 28;
        high |= chunk >>> 4;
      } else {
        high |= chunk << (shift - 32);
      }
      shift += 7;
      count += 1;
      if ((b & 0x80) === 0) {
        const unsigned = (high >>> 0) * 0x100000000 + (low >>> 0);
        return { value: unsigned, int32: low | 0, nextPos: pos };
      }
    }
    throw new Error('Protobuf 变长整数解析异常或数据截断');
  }

  function skipPbField(buf, pos, wireType) {
    if (wireType === 0) return readPbVarint(buf, pos).nextPos;
    if (wireType === 1) {
      if (pos + 8 > buf.length) throw new Error('Protobuf 数据截断');
      return pos + 8;
    }
    if (wireType === 2) {
      const len = readPbVarint(buf, pos);
      const next = len.nextPos + len.value;
      if (next > buf.length) throw new Error('Protobuf 长度字段越界');
      return next;
    }
    if (wireType === 5) {
      if (pos + 4 > buf.length) throw new Error('Protobuf 数据截断');
      return pos + 4;
    }
    throw new Error('不支持的 Protobuf 字段类型');
  }

  function extractEmailFromLabel(text) {
    const m = String(text || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    return m ? m[0].trim() : '';
  }

  function normalizeOtpEntry(raw) {
    const rawName = String(raw.name || '').trim();
    let issuer = String(raw.issuer || '').trim();
    let accountName = rawName;
    if (rawName.includes(':')) {
      const idx = rawName.indexOf(':');
      const prefix = rawName.slice(0, idx).trim();
      const suffix = rawName.slice(idx + 1).trim();
      if (!issuer && prefix) issuer = prefix;
      if (suffix) accountName = suffix;
    }
    const email = extractEmailFromLabel(accountName) || extractEmailFromLabel(rawName);
    const algoMap = { 0: 'SHA1', 1: 'SHA1', 2: 'SHA256', 3: 'SHA512', 4: 'MD5' };
    const algorithm = typeof raw.algorithm === 'string'
      ? raw.algorithm.toUpperCase()
      : (algoMap[raw.algorithm] || 'SHA1');
    const digits = raw.digits === 2 || raw.digits === 8 ? 8 : 6;
    const type = raw.type === 1 || String(raw.type || '').toUpperCase() === 'HOTP' ? 'HOTP' : 'TOTP';
    const secret = extractSecret(raw.secret || '');
    const supported = Boolean(secret.length >= 8 && type === 'TOTP' && algorithm === 'SHA1' && digits === 6);
    const warnReasons = [];
    if (type !== 'TOTP') warnReasons.push(`类型为 ${type}（当前仅支持 TOTP）`);
    if (algorithm !== 'SHA1') warnReasons.push(`算法为 ${algorithm}（当前仅支持 SHA1）`);
    if (digits !== 6) warnReasons.push(`位数为 ${digits} 位（当前仅支持 6 位）`);
    return {
      secret,
      name: rawName,
      accountName: accountName || email || rawName || '未命名账号',
      email,
      issuer: issuer || (/@gmail\.com$/i.test(email) ? 'Google' : ''),
      algorithm,
      digits,
      type,
      supported,
      warning: warnReasons.join('，')
    };
  }

  function isMigrationUri(raw) {
    return /^otpauth-migration:\/\//i.test(String(raw || '').trim());
  }

  function parseOtpMigrationUri(raw) {
    const text = String(raw || '').trim();
    if (!isMigrationUri(text)) {
      throw new Error('不是有效的 Google 身份验证器批量导出链接 (otpauth-migration://)');
    }
    let dataParam = '';
    try {
      const u = new URL(text);
      dataParam = u.searchParams.get('data') || '';
    } catch (_) {
      const m = text.match(/[?&]data=([^&#]+)/i);
      if (m) {
        try { dataParam = decodeURIComponent(m[1]); } catch (__) { dataParam = m[1]; }
      }
    }
    if (!dataParam) {
      throw new Error('Google 导出二维码缺少 data 参数');
    }

    const buf = decodeBase64Bytes(dataParam);
    if (!buf.length) {
      throw new Error('Google 导出二维码内容为空或 Base64 格式无效');
    }

    const decoder = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;
    const decodeUtf8 = (slice) => {
      if (decoder) return decoder.decode(slice);
      let s = '';
      for (let i = 0; i < slice.length; i++) s += String.fromCharCode(slice[i]);
      return s;
    };

    const parseOtpParam = (sub) => {
      let p = 0;
      const item = { secret: '', name: '', issuer: '', algorithm: 1, digits: 1, type: 2, counter: 0 };
      while (p < sub.length) {
        const tag = readPbVarint(sub, p);
        p = tag.nextPos;
        const field = tag.value >>> 3;
        const wire = tag.value & 7;
        if (wire === 2) {
          const len = readPbVarint(sub, p);
          p = len.nextPos;
          const end = p + len.value;
          if (end > sub.length) throw new Error('账号密钥数据截断');
          const slice = sub.subarray(p, end);
          p = end;
          if (field === 1) item.secret = base32Encode(slice);
          else if (field === 2) item.name = decodeUtf8(slice);
          else if (field === 3) item.issuer = decodeUtf8(slice);
        } else if (wire === 0) {
          const v = readPbVarint(sub, p);
          p = v.nextPos;
          if (field === 4) item.algorithm = v.int32;
          else if (field === 5) item.digits = v.int32;
          else if (field === 6) item.type = v.int32;
          else if (field === 7) item.counter = v.value;
        } else {
          p = skipPbField(sub, p, wire);
        }
      }
      return normalizeOtpEntry(item);
    };

    let pos = 0;
    const payload = { kind: 'migration', version: 1, batchSize: 1, batchIndex: 0, batchId: 0, items: [] };
    while (pos < buf.length) {
      const tag = readPbVarint(buf, pos);
      pos = tag.nextPos;
      const field = tag.value >>> 3;
      const wire = tag.value & 7;
      if (wire === 2) {
        const len = readPbVarint(buf, pos);
        pos = len.nextPos;
        const end = pos + len.value;
        if (end > buf.length) throw new Error('批量导出数据截断');
        const slice = buf.subarray(pos, end);
        pos = end;
        if (field === 1) {
          const entry = parseOtpParam(slice);
          if (entry.secret) payload.items.push(entry);
        }
      } else if (wire === 0) {
        const v = readPbVarint(buf, pos);
        pos = v.nextPos;
        if (field === 2) payload.version = v.int32;
        else if (field === 3) payload.batchSize = Math.max(1, v.int32);
        else if (field === 4) payload.batchIndex = Math.max(0, v.int32);
        else if (field === 5) payload.batchId = v.int32;
      } else {
        pos = skipPbField(buf, pos, wire);
      }
    }

    if (!payload.items.length) {
      throw new Error('未在该 Google 导出二维码中解析到有效的 2FA 密钥');
    }
    return payload;
  }

  function parseSingleOtpAuthUri(raw) {
    const text = String(raw || '').trim();
    if (!/^otpauth:\/\//i.test(text)) return null;
    try {
      const u = new URL(text);
      const otpType = (u.hostname || u.host || 'totp').toUpperCase();
      let label = decodeURIComponent(String(u.pathname || '').replace(/^\/+/, ''));
      const secret = extractSecret(u.searchParams.get('secret') || '');
      if (secret.length < 8) return null;
      const issuer = u.searchParams.get('issuer') || '';
      const algorithm = (u.searchParams.get('algorithm') || 'SHA1').toUpperCase();
      const digits = Number(u.searchParams.get('digits')) === 8 ? 8 : 6;
      return {
        kind: 'single',
        version: 1,
        batchSize: 1,
        batchIndex: 0,
        batchId: 0,
        items: [normalizeOtpEntry({ secret, name: label, issuer, algorithm, digits, type: otpType })]
      };
    } catch (_) {
      const sec = extractSecret(text);
      if (sec.length < 8) return null;
      return {
        kind: 'single',
        version: 1,
        batchSize: 1,
        batchIndex: 0,
        batchId: 0,
        items: [normalizeOtpEntry({ secret: sec, name: '', issuer: '', algorithm: 'SHA1', digits: 6, type: 'TOTP' })]
      };
    }
  }

  function parseOtpQrPayload(raw) {
    const text = String(raw || '').trim();
    if (!text) throw new Error('二维码内容为空');
    if (isMigrationUri(text)) return parseOtpMigrationUri(text);
    const single = parseSingleOtpAuthUri(text);
    if (single) return single;
    throw new Error('识别到二维码但不是有效的 Google 2FA (otpauth:// 或 otpauth-migration://) 内容');
  }

  function decodeQrFromRgba(rgba, w, h, jsQrFn) {
    const fn = typeof jsQrFn === 'function' ? jsQrFn : global.jsQR;
    if (typeof fn !== 'function' || !rgba || !w || !h) return null;

    const tryRun = (buf, cw, ch, inv) => {
      const decoded = fn(buf, cw, ch, { inversionAttempts: inv || 'dontInvert' });
      return decoded && decoded.data ? String(decoded.data).trim() : null;
    };

    // Pass 1: native adaptive binarizer on full image
    const direct = tryRun(rgba, w, h, 'attemptBoth');
    if (direct) return direct;

    // Precompute grayscale once for crisp multi-threshold passes (solves JPEG ringing on dense Google export QRs!)
    const pxCount = w * h;
    const lum = new Uint8Array(pxCount);
    for (let i = 0, p = 0; i < pxCount; i++, p += 4) {
      lum[i] = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
    }

    const scratch = new Uint8ClampedArray(rgba.length);
    const applyThreshold = (th, srcLum, count, outBuf) => {
      for (let i = 0, p = 0; i < count; i++, p += 4) {
        const v = srcLum[i] < th ? 0 : 255;
        outBuf[p] = v;
        outBuf[p + 1] = v;
        outBuf[p + 2] = v;
        outBuf[p + 3] = 255;
      }
    };

    // Pass 2: dark-leaning & balanced fixed thresholds (105 hits iOS/Android JPEG screenshots cleanly)
    const thresholds = [105, 130, 82, 160];
    for (let t = 0; t < thresholds.length; t++) {
      applyThreshold(thresholds[t], lum, pxCount, scratch);
      const hit = tryRun(scratch, w, h, thresholds[t] === 130 ? 'attemptBoth' : 'dontInvert');
      if (hit) return hit;
    }

    // Pass 3: for tall/wide phone screenshots, isolate central band (strips phone header/buttons)
    const isTall = h > w * 1.25;
    const isWide = w > h * 1.25;
    if (isTall || isWide) {
      const x0 = isWide ? Math.floor(w * 0.16) : 0;
      const y0 = isTall ? Math.floor(h * 0.22) : 0;
      const cw = isWide ? Math.max(1, Math.floor(w * 0.68)) : w;
      const ch = isTall ? Math.max(1, Math.floor(h * 0.62)) : h;
      const cropRgba = new Uint8ClampedArray(cw * ch * 4);
      const cropLum = new Uint8Array(cw * ch);
      for (let y = 0; y < ch; y++) {
        const srcRow = (y0 + y) * w + x0;
        const dstRow = y * cw;
        for (let x = 0; x < cw; x++) {
          const si = (srcRow + x) * 4;
          const di = (dstRow + x) * 4;
          cropRgba[di] = rgba[si];
          cropRgba[di + 1] = rgba[si + 1];
          cropRgba[di + 2] = rgba[si + 2];
          cropRgba[di + 3] = 255;
          cropLum[dstRow + x] = lum[srcRow + x];
        }
      }
      const cropDirect = tryRun(cropRgba, cw, ch, 'attemptBoth');
      if (cropDirect) return cropDirect;
      const cropScratch = new Uint8ClampedArray(cw * ch * 4);
      for (let t = 0; t < 3; t++) {
        applyThreshold(thresholds[t], cropLum, cw * ch, cropScratch);
        const hit = tryRun(cropScratch, cw, ch, 'dontInvert');
        if (hit) return hit;
      }
    }

    return null;
  }

  async function scanQrFromBlob(blob) {
    if (!blob) throw new Error('未检测到图片内容');

    // Primary: 100% offline pure-JS multi-pass jsQR decoder (handles dense Google export screenshots cleanly)
    if (typeof global.jsQR === 'function') {
      const bitmap = await createImageBitmap(blob);
      try {
        const renderAndDecode = (maxSide, upscaleFactor) => {
          const natW = bitmap.width || 1;
          const natH = bitmap.height || 1;
          const scale = upscaleFactor
            ? upscaleFactor
            : Math.min(1, maxSide / Math.max(natW, natH));
          const w = Math.max(1, Math.round(natW * scale));
          const h = Math.max(1, Math.round(natH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = !upscaleFactor;
          ctx.drawImage(bitmap, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          return decodeQrFromRgba(imgData.data, w, h, global.jsQR);
        };

        // 1. High-res full detail pass (preserves crisp dense QR modules on 919x2000 / 1170x2532 screenshots)
        const hiResHit = renderAndDecode(2200, 0);
        if (hiResHit) return hiResHit;

        // 2. Medium downscale pass (helps noisy 4K camera captures)
        if (Math.max(bitmap.width || 0, bitmap.height || 0) > 1300) {
          const medHit = renderAndDecode(1080, 0);
          if (medHit) return medHit;
        }

        // 3. 2x crisp upscale pass (helps small cropped screenshots)
        if (Math.max(bitmap.width || 0, bitmap.height || 0) < 950) {
          const upHit = renderAndDecode(0, 2);
          if (upHit) return upHit;
        }
      } finally {
        if (typeof bitmap.close === 'function') bitmap.close();
      }
    }

    // Secondary fallback: native BarcodeDetector if available
    if (typeof global.BarcodeDetector === 'function') {
      const detector = new global.BarcodeDetector({ formats: ['qr_code'] });
      const bitmap = await createImageBitmap(blob);
      try {
        const results = await detector.detect(bitmap);
        if (results && results.length && results[0].rawValue) {
          return String(results[0].rawValue).trim();
        }
      } finally {
        if (typeof bitmap.close === 'function') bitmap.close();
      }
    }

    throw new Error('未在图片中识别到清晰的二维码，请裁切放大二维码后重试或直接粘贴密钥/导出链接');
  }

  const PVTotp = {
    extractSecret,
    base32Encode,
    base32Decode,
    generateTotp,
    buildOtpAuthUri,
    buildOtpMigrationUris,
    isMigrationUri,
    parseOtpMigrationUri,
    parseSingleOtpAuthUri,
    parseOtpQrPayload,
    decodeQrFromRgba,
    encodeQrMatrix,
    renderQrSvg,
    scanQrFromBlob
  };

  /* ==========================================================================
     5. PVAudit — Offline Security Radar, Keep-Alive, Rarity & 365-Day Stats
     ========================================================================== */
  function analyzePassword(pwd) {
    const s = String(pwd || '');
    if (!s) return { score: 0, label: '空密码', color: '#be123c', pct: 8 };
    let pts = 0;
    if (s.length >= 8) pts += 20;
    if (s.length >= 12) pts += 22;
    if (s.length >= 16) pts += 12;
    if (/[a-z]/.test(s)) pts += 10;
    if (/[A-Z]/.test(s)) pts += 12;
    if (/[0-9]/.test(s)) pts += 10;
    if (/[^A-Za-z0-9]/.test(s)) pts += 18;
    if (/^(google|password|admin|qwerty|123456|demo|test|gmail)/i.test(s) || /(202[0-9]|1234|abcd)/i.test(s)) pts -= 36;
    if (/(.)\1{2,}/.test(s)) pts -= 14;
    pts = Math.max(8, Math.min(100, pts));
    if (pts >= 80) return { score: 4, label: '极强', color: '#147a56', pct: pts };
    if (pts >= 60) return { score: 3, label: '较强', color: '#0284c7', pct: pts };
    if (pts >= 40) return { score: 2, label: '一般', color: '#d97706', pct: pts };
    return { score: 1, label: '弱密码', color: '#e11d48', pct: pts };
  }

  function generateStrongPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    const arr = new Uint32Array(16);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < arr.length; i++) out += chars[arr[i] % chars.length];
    return out;
  }

  function parseDayStr(str) {
    const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    d.setHours(0, 0, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function getDormantDays(acc) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let latest = null;
    const consider = (str) => {
      const dt = parseDayStr(str);
      if (dt && (!latest || dt > latest)) latest = dt;
    };
    (acc && acc.logs ? acc.logs : []).forEach((l) => {
      if (l && l.actionTag !== '登录失败') consider(l.timestamp);
    });
    if (acc && acc.baseActivity && typeof acc.baseActivity === 'object') {
      Object.keys(acc.baseActivity).forEach((k) => {
        if (Number(acc.baseActivity[k]) > 0) consider(k);
      });
    }
    if (!latest && acc && acc.createdAt) consider(acc.createdAt);
    if (!latest) return 0;
    return Math.max(0, Math.round((today.getTime() - latest.getTime()) / 86400000));
  }

  function getPetMood(acc) {
    const dormant = getDormantDays(acc);
    const latestLog = acc && Array.isArray(acc.logs) && acc.logs[0];
    if (acc && (acc.status === 'attention' || (latestLog && latestLog.actionTag === '登录失败'))) {
      return { type: 'alert', badge: '!', cls: 'alert', text: '有点委屈（最近有异常）' };
    }
    if ((acc && acc.status === 'cooldown') || dormant >= 90) {
      return { type: 'sleep', badge: 'Zzz', cls: 'zzz', text: dormant >= 90 ? `打瞌睡中（${dormant}天未登录）` : '冷却休眠中' };
    }
    return { type: 'happy', badge: '✦', cls: 'star', text: '元气满满（状态极佳）' };
  }

  function getAccountRarity(loginCount) {
    const n = Math.max(0, Number(loginCount) || 0);
    if (n >= 25) return { id: 'legendary', label: 'LEGENDARY 虹光', cls: 'rarity-legendary', tier: 'tier-legendary', lv: Math.min(99, 10 + n) };
    if (n >= 15) return { id: 'epic', label: 'EPIC 鎏金', cls: 'rarity-epic', tier: 'tier-epic', lv: 10 + n };
    if (n >= 8) return { id: 'rare', label: 'RARE 薄荷', cls: 'rarity-rare', tier: 'tier-rare', lv: 10 + n };
    return { id: 'common', label: 'COMMON 暖石', cls: 'rarity-common', tier: 'tier-common', lv: 10 + n };
  }

  function computeVaultAudit(accounts) {
    const list = Array.isArray(accounts) ? accounts : [];
    const findings = [];
    const pwdMap = new Map();
    list.forEach((a) => {
      if (!a.password) return;
      const arr = pwdMap.get(a.password) || [];
      arr.push(a);
      pwdMap.set(a.password, arr);
    });

    let penalty = 0;
    let reuseCount = 0;
    let weakCount = 0;
    let dormantCount = 0;
    let lowCodesCount = 0;

    pwdMap.forEach((accs) => {
      if (accs.length > 1) {
        penalty += 14;
        accs.forEach((a) => {
          reuseCount += 1;
          findings.push({
            sev: 'high',
            type: 'reuse',
            acc: a,
            title: `密码复用风险（与另 ${accs.length - 1} 个账号密码相同）`,
            desc: `撞库隐患：建议为「${a.alias}」生成独立 16 位高强度密码。`,
            actionLabel: '🎲 一键换强密码',
            actionType: 'fixPwd'
          });
        });
      }
    });

    list.forEach((a) => {
      const st = analyzePassword(a.password);
      if (st.score <= 2) {
        weakCount += 1;
        penalty += 14;
        findings.push({
          sev: 'high',
          type: 'weak',
          acc: a,
          title: `弱密码预警（强度：${st.label}）`,
          desc: '密码偏短或包含常见词/年份模式，建议升级为 16 位 CSPRNG 随机密码。',
          actionLabel: '🎲 一键换强密码',
          actionType: 'fixPwd'
        });
      }

      const dormant = getDormantDays(a);
      if (dormant >= 180) {
        dormantCount += 1;
        penalty += dormant >= 365 ? 10 : 6;
        const left = Math.max(0, 730 - dormant);
        findings.push({
          sev: dormant >= 365 ? 'high' : 'med',
          type: 'dormant',
          acc: a,
          title: `防 Google 2年删号保活：已沉睡 ${dormant} 天`,
          desc: `距离 Google 730 天不活跃清理线剩余约 ${left} 天，建议尽快登录并打卡保活。`,
          actionLabel: '🚀 立即打卡保活',
          actionType: 'keepAlive'
        });
      }

      const codes = Array.isArray(a.recoveryCodes) ? a.recoveryCodes : [];
      const avail = codes.filter((c) => !c.used).length;
      if (codes.length > 0 && avail <= 2) {
        lowCodesCount += 1;
        penalty += 6;
        findings.push({
          sev: 'med',
          type: 'codes',
          acc: a,
          title: `一次性恢复码告急（仅剩 ${avail}/${codes.length} 组）`,
          desc: '建议前往 Google 安全中心重新生成一批 10 组备用恢复码。',
          actionLabel: '🔑 前往补充',
          actionType: 'gotoCodes'
        });
      }

      if (!a.totpSecret) {
        penalty += 3;
        findings.push({
          sev: 'med',
          type: 'no2fa',
          acc: a,
          title: '尚未绑定离线 2FA 动态码',
          desc: '绑定后可在本地实时生成 30 秒 6 位 TOTP 验证码，无需掏手机翻验证器。',
          actionLabel: '📷 绑定 2FA',
          actionType: 'openTotp'
        });
      }
    });

    const score = list.length ? Math.max(25, Math.min(100, 100 - penalty)) : 100;
    const grade = score >= 95 ? 'S' : score >= 85 ? 'A' : score >= 72 ? 'B' : score >= 58 ? 'C' : 'D';
    const gradeCls = score >= 85 ? '' : score >= 68 ? 'mid' : 'low';
    const totpBound = list.filter((a) => Boolean(a.totpSecret)).length;

    return {
      score,
      grade,
      gradeCls,
      findings,
      stats: { reuseCount, weakCount, dormantCount, lowCodesCount, totpBound, total: list.length }
    };
  }

  function build365DayStats(accounts) {
    const list = Array.isArray(accounts) ? accounts : [];
    const dayTotals = {};
    const dayBreakdown = {};
    const purposeCounts = {};

    list.forEach((acc) => {
      if (acc.baseActivity && typeof acc.baseActivity === 'object') {
        Object.entries(acc.baseActivity).forEach(([k, v]) => {
          const n = Number(v) || 0;
          if (n > 0) {
            dayTotals[k] = (dayTotals[k] || 0) + n;
            if (!dayBreakdown[k]) dayBreakdown[k] = [];
            dayBreakdown[k].push({ alias: acc.alias, count: n, fail: false });
          }
        });
      }
      (acc.logs || []).forEach((l) => {
        const day = String(l.timestamp || '').slice(0, 10);
        const tag = l.actionTag || '其他';
        purposeCounts[tag] = (purposeCounts[tag] || 0) + 1;
        if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
          dayTotals[day] = (dayTotals[day] || 0) + 1;
          if (!dayBreakdown[day]) dayBreakdown[day] = [];
          dayBreakdown[day].push({ alias: acc.alias, tag, fail: tag === '登录失败' });
        }
      });
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const pad2 = (n) => String(n).padStart(2, '0');
    const yearDays = [];
    let curStreak = 0;
    let longestStreak = 0;
    for (let i = 363; i >= 0; i--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
      const count = dayTotals[key] || 0;
      const hasFail = Boolean((dayBreakdown[key] || []).some((x) => x.fail));
      if (count > 0) {
        curStreak += 1;
        if (curStreak > longestStreak) longestStreak = curStreak;
      } else {
        curStreak = 0;
      }
      yearDays.push({ key, count, hasFail, items: dayBreakdown[key] || [] });
    }

    const activeDays = yearDays.filter((d) => d.count > 0).length;
    const totalLogins = list.reduce((sum, a) => sum + (Number(a.loginCount) || 0), 0);
    const topAccounts = [...list].sort((a, b) => (Number(b.loginCount) || 0) - (Number(a.loginCount) || 0)).slice(0, 5);
    const sortedPurposes = Object.entries(purposeCounts).sort((a, b) => b[1] - a[1]);

    return { yearDays, activeDays, totalLogins, longestStreak, topAccounts, sortedPurposes };
  }

  const PVAudit = {
    analyzePassword,
    generateStrongPassword,
    getDormantDays,
    getPetMood,
    getAccountRarity,
    computeVaultAudit,
    build365DayStats
  };

  global.PVSound = PVSound;
  global.PVConfetti = { burst: burstConfetti };
  global.PVPetFx = { spawn: spawnPetReaction };
  global.PVTotp = PVTotp;
  global.PVAudit = PVAudit;
})(window);
