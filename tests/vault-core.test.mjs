import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VaultManager, normalizeRecoveryCodes, normalizeAccount, normalizeTotpSecret, normalizeCategories, normalizeVaultData, encryptPayload, decryptPayload } from '../shared/vault-core.mjs';
import { createVaultServer } from '../server/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename), '..');

async function makeTempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'pixel-vault-test-'));
}

function rawHttpGet(port, rawPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method: 'GET', headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('normalizeRecoveryCodes parses multiline + Google 2-column tab paste and preserves usedAt', () => {
  const input = [
    '1. 8492 1034\t2. 3175 6920 (已用)',
    '5821 4409 [used]   9043-7261'
  ].join('\n');
  const existing = [{ code: '3175 6920', used: true, usedAt: '2026-11-01 09:30' }];
  const parsed = normalizeRecoveryCodes(input, existing);
  assert.equal(parsed.length, 4);
  assert.equal(parsed[0].code, '8492 1034');
  assert.equal(parsed[0].used, false);
  assert.equal(parsed[1].code, '3175 6920');
  assert.equal(parsed[1].used, true);
  assert.equal(parsed[1].usedAt, '2026-11-01 09:30', 'existing usedAt should be preserved');
  assert.equal(parsed[2].code, '5821 4409');
  assert.equal(parsed[2].used, true);
  assert.equal(parsed[3].code, '9043-7261');
  assert.equal(parsed[3].used, false);
});

test('VaultManager persists accounts with phone, recoveryCodes, login logs, and handles concurrent writes safely', async () => {
  const dir = await makeTempDir();
  try {
    const vm = new VaultManager(dir);
    const status = await vm.init();
    assert.equal(status.encrypted, false);
    assert.equal(status.isDemo, true);

    const initial = await vm.getVault();
    assert.ok(initial.accounts.length >= 5);
    assert.ok(initial.accounts[0].phone.length > 0);
    assert.ok(initial.accounts[0].recoveryCodes.length >= 6);

    // Concurrent serialized writes stress test
    const writes = [];
    for (let i = 1; i <= 8; i++) {
      const copy = structuredClone(initial);
      copy.isDemo = false;
      copy.accounts[0].loginCount = 24 + i;
      copy.accounts[0].phone = `+86 136 9999 000${i}`;
      writes.push(vm.saveVault(copy, { forceBackup: i === 1 }));
    }
    await Promise.all(writes);

    const vm2 = new VaultManager(dir);
    await vm2.init();
    const reloaded = await vm2.getVault();
    assert.equal(reloaded.isDemo, false);
    assert.equal(reloaded.accounts[0].loginCount, 32);
    assert.equal(reloaded.accounts[0].phone, '+86 136 9999 0008');

    const backups = await vm2.listBackups();
    assert.ok(backups.length >= 1, 'rolling backup should be created');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('VaultManager AES-256-GCM encryption purges plaintext backups and requires currentPasscode even when unlocked', async () => {
  const dir = await makeTempDir();
  try {
    const vm = new VaultManager(dir);
    await vm.init();
    const v = await vm.getVault();
    const secretMarker = 'UNIQUE-SECRET-PASS-9941';
    v.accounts[0].password = secretMarker;
    await vm.saveVault(v, { forceBackup: true });

    // Confirm a plaintext backup existed prior to enabling encryption
    assert.ok((await vm.listBackups()).length >= 1);

    // Enable encryption: MUST encrypt vault.json AND purge plaintext backups
    await vm.setPasscode('secret-pass-2026');

    const rawOnDisk = await fs.readFile(path.join(dir, 'vault.json'), 'utf8');
    assert.equal(JSON.parse(rawOnDisk).format, 'pixel-vault-encrypted');
    assert.ok(!rawOnDisk.includes(secretMarker), 'vault.json must not contain plaintext secret');

    const backupFiles = await fs.readdir(path.join(dir, 'backups'));
    for (const f of backupFiles) {
      const content = await fs.readFile(path.join(dir, 'backups', f), 'utf8');
      assert.ok(!content.includes(secretMarker), `backup ${f} must not leak plaintext secret`);
    }

    // H1 regression: changing passcode while unlocked MUST reject null / empty / wrong currentPasscode
    await assert.rejects(() => vm.setPasscode('hijacked-9999', null), /当前主口令/);
    await assert.rejects(() => vm.setPasscode('hijacked-9999', 'wrong-pass'), /不正确/);
    await vm.setPasscode('rotated-pass-2026', 'secret-pass-2026');

    await vm.lock();
    assert.equal((await vm.getStatus()).locked, true);
    await assert.rejects(() => vm.getVault(), /已锁定/);
    await assert.rejects(() => vm.unlock('secret-pass-2026'), /主口令错误/);

    const unlocked = await vm.unlock('rotated-pass-2026');
    assert.equal(unlocked.accounts[0].password, secretMarker);

    // Encrypted export & import round-trip
    const bundle = await vm.exportBundle({ encrypted: true, passcode: 'export-key-99' });
    assert.ok(bundle.filename.endsWith('.pvault'));
    await vm.clearAllAccounts();
    assert.equal((await vm.getVault()).accounts.length, 0);

    await assert.rejects(() => vm.importBundle(bundle.content, { mode: 'replace', passcode: 'bad-key' }), /主口令错误/);
    const imported = await vm.importBundle(bundle.content, { mode: 'replace', passcode: 'export-key-99' });
    assert.equal(imported.accounts[0].password, secretMarker);

    // Disable encryption
    await assert.rejects(() => vm.disablePasscode('wrong'), /不正确/);
    await vm.disablePasscode('rotated-pass-2026');
    const plainOnDisk = JSON.parse(await fs.readFile(path.join(dir, 'vault.json'), 'utf8'));
    assert.ok(Array.isArray(plainOnDisk.accounts));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('decryptPayload rejects tampered ciphertext, truncated GCM auth tags, and out-of-range PBKDF2 iterations', () => {
  const env = encryptPayload({ accounts: [], prefs: { theme: 'dark', zoomMode: 'auto' } }, 'my-pass-123');

  // Tampered ciphertext
  const tampered = structuredClone(env);
  const bytes = Buffer.from(tampered.ciphertext, 'base64');
  bytes[0] ^= 0xff;
  tampered.ciphertext = bytes.toString('base64');
  assert.throws(() => decryptPayload(tampered, 'my-pass-123'), /主口令错误或加密文件已损坏/);

  // C3 regression: truncated 4-byte authTag MUST be rejected
  const truncTag = structuredClone(env);
  truncTag.cipher.tag = Buffer.from(env.cipher.tag, 'base64').subarray(0, 4).toString('base64');
  assert.throws(() => decryptPayload(truncTag, 'my-pass-123'), /主口令错误或加密文件已损坏/);

  // C3 regression: unbounded/tiny PBKDF2 iterations MUST be rejected
  const hugeIter = structuredClone(env);
  hugeIter.kdf.iterations = 2000000000;
  assert.throws(() => decryptPayload(hugeIter, 'my-pass-123'), /迭代参数异常/);

  const tinyIter = structuredClone(env);
  tinyIter.kdf.iterations = 1;
  assert.throws(() => decryptPayload(tinyIter, 'my-pass-123'), /迭代参数异常/);
});

test('Local HTTP Server enforces token byte-length, exact host/origin, sibling-prefix traversal defense, and JSON body validation', async () => {
  const dir = await makeTempDir();
  const fakeRoot = await makeTempDir();
  const fakePublic = path.join(fakeRoot, 'public');
  const siblingSecret = path.join(fakeRoot, 'public-secret');
  await fs.mkdir(fakePublic, { recursive: true });
  await fs.mkdir(siblingSecret, { recursive: true });
  await fs.writeFile(path.join(fakePublic, 'index.html'), '<meta name="pv-token" content="__PV_SESSION_TOKEN__">', 'utf8');
  await fs.writeFile(path.join(siblingSecret, 'leak.txt'), 'TOP-SECRET', 'utf8');

  const srv = await createVaultServer({ dataDir: dir, publicDir: fakePublic, port: 0 });
  try {
    // 1. HTML contains injected session token
    const htmlRes = await fetch(`${srv.url}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes(srv.sessionToken));
    assert.ok(!html.includes('__PV_SESSION_TOKEN__'));

    // 2. Missing token returns 401
    const unauth = await fetch(`${srv.url}/api/vault`);
    assert.equal(unauth.status, 401);

    // 3. Multi-byte UTF-8 token with same char length (48) returns 401, not 400 RangeError
    const multiByteToken = '\u00e9'.repeat(srv.sessionToken.length);
    const mbRes = await rawHttpGet(srv.port, '/api/vault', {
      Host: `127.0.0.1:${srv.port}`,
      'X-PV-Token': multiByteToken
    });
    assert.equal(mbRes.status, 401);

    // 4. Cross-origin request returns 403
    const badOrigin = await fetch(`${srv.url}/api/vault`, {
      headers: { 'X-PV-Token': srv.sessionToken, Origin: 'https://evil.example.com' }
    });
    assert.equal(badOrigin.status, 403);

    // 5. Wrong Host port returns 403
    const badHost = await rawHttpGet(srv.port, '/api/health', { Host: '127.0.0.1:9999' });
    assert.equal(badHost.status, 403);

    // 6. H2 regression: raw sibling-prefix path traversal blocked with 403
    const siblingAttempt = await rawHttpGet(srv.port, '/..%2fpublic-secret/leak.txt', {
      Host: `127.0.0.1:${srv.port}`
    });
    assert.equal(siblingAttempt.status, 403);
    assert.ok(!siblingAttempt.body.includes('TOP-SECRET'));

    // 7. JSON `null` body returns clean 400 (not unhandled TypeError)
    const nullBodyRes = await fetch(`${srv.url}/api/vault`, {
      method: 'PUT',
      headers: { 'X-PV-Token': srv.sessionToken, 'Content-Type': 'application/json' },
      body: 'null'
    });
    assert.equal(nullBodyRes.status, 400);

    // 8. Health probe works on loopback
    const healthRes = await fetch(`${srv.url}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.app, 'pixel-vault');

    // 9. Valid GET + PUT round-trip
    const getRes = await fetch(`${srv.url}/api/vault`, {
      headers: { 'X-PV-Token': srv.sessionToken }
    });
    assert.equal(getRes.status, 200);
    const { data } = await getRes.json();
    data.accounts[0].alias = 'HTTP 测试修改成功';
    const putRes = await fetch(`${srv.url}/api/vault`, {
      method: 'PUT',
      headers: { 'X-PV-Token': srv.sessionToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ data })
    });
    assert.equal(putRes.status, 200);
    const putBody = await putRes.json();
    assert.equal(putBody.data.accounts[0].alias, 'HTTP 测试修改成功');
  } finally {
    await srv.close();
    await fs.rm(dir, { recursive: true, force: true });
    await fs.rm(fakeRoot, { recursive: true, force: true });
  }
});

test('normalizeAccount supports all 32 pixel avatars, ownership categories, and 登录失败 logs', () => {
  const allAvatars = [
    'cat', 'robot', 'sprout', 'coffee', 'star', 'ghost', 'key', 'crystal',
    'shiba', 'bunny', 'frog', 'panda', 'fox', 'penguin', 'mushroom', 'potion',
    'pikachu', 'kirby', 'mario', 'link', 'pokeball', 'slime', 'yoshi', 'boo',
    'squid', 'gameboy', 'korok', 'fireflower', 'snorlax', 'eevee', 'gengar', 'turnip'
  ];
  for (const av of allAvatars) {
    const acc = normalizeAccount({ avatar: av, alias: av, email: `${av}@gmail.com` });
    assert.equal(acc.avatar, av);
    assert.equal(acc.category, '自建号');
  }
  const bought = normalizeAccount({
    avatar: 'potion',
    alias: '美区老号',
    email: 'bought@gmail.com',
    category: '购入号',
    logs: [{ id: 'f1', timestamp: '2026-12-06 20:00', actionTag: '登录失败', memo: '风控拦截' }]
  });
  assert.equal(bought.category, '购入号');
  assert.equal(bought.logs[0].actionTag, '登录失败');
});

test('Windows .bat and .vbs launchers strictly use CRLF line endings', async () => {
  for (const name of ['启动-轻量桌面窗口.bat', '启动-桌面软件版.bat', '启动-轻量桌面窗口（静默无黑框）.vbs', '创建桌面快捷方式.bat']) {
    const raw = await fs.readFile(path.join(ROOT_DIR, name), 'utf8');
    const bareLf = raw.replace(/\r\n/g, '').includes('\n');
    assert.equal(bareLf, false, `${name} must use CRLF line endings for Windows cmd.exe compatibility`);
  }
});

test('PixelVault multi-resolution icons exist with valid PNG and ICO headers', async () => {
  const ico = await fs.readFile(path.join(ROOT_DIR, 'electron', 'icon.ico'));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.ok(ico.readUInt16LE(4) >= 5, 'electron/icon.ico should embed multiple icon sizes');

  const favIco = await fs.readFile(path.join(ROOT_DIR, 'public', 'favicon.ico'));
  assert.equal(favIco.readUInt16LE(2), 1);
  assert.ok(favIco.readUInt16LE(4) >= 4, 'public/favicon.ico should embed multiple icon sizes');

  const png = await fs.readFile(path.join(ROOT_DIR, 'electron', 'icon.png'));
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test('V2.0 normalizeTotpSecret, schema v3 prefs (4 themes/refract/sfx/clipClearSec), and offline TOTP/QR engine', async () => {
  assert.equal(normalizeTotpSecret('otpauth://totp/Google:test@gmail.com?secret=jbsw-y3dp ehpk3pxp&issuer=Google'), 'JBSWY3DPEHPK3PXP');
  assert.equal(normalizeTotpSecret('  nb2h i4dt hixs 653x '), 'NB2HI4DTHIXS653X');

  const norm = normalizeVaultData({
    prefs: { theme: 'matcha', zoomMode: '115', refract: false, sfx: false, clipClearSec: 60 },
    accounts: [{ alias: '2FA 号', email: 'a@gmail.com', totpSecret: 'otpauth://totp/Google:a?secret=JBSWY3DPEHPK3PXP' }]
  });
  assert.equal(norm.schemaVersion, 3);
  assert.equal(norm.prefs.theme, 'matcha');
  assert.equal(norm.prefs.refract, false);
  assert.equal(norm.prefs.sfx, false);
  assert.equal(norm.prefs.clipClearSec, 60);
  assert.equal(norm.accounts[0].totpSecret, 'JBSWY3DPEHPK3PXP');

  // Verify public/v2-engine.js syntax + RFC-6238 TOTP accuracy + ISO-18004 QR matrix generation
  const v2Src = await fs.readFile(path.join(ROOT_DIR, 'public', 'v2-engine.js'), 'utf8');
  const mockWin = { AudioContext: null };
  new Function('window', 'document', 'crypto', v2Src)(mockWin, { getElementById: () => null }, globalThis.crypto);
  const rfc = mockWin.PVTotp.generateTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59 * 1000);
  assert.equal(rfc.code, '287082', 'RFC-6238 SHA-1 test vector at t=59 must equal 287082');

  const uri = 'otpauth://totp/Google:dev@gmail.com?secret=JBSWY3DPEHPK3PXP&issuer=Google';
  const qrSvg = mockWin.PVTotp.renderQrSvg(uri, 120);
  assert.ok(qrSvg.startsWith('<svg') && qrSvg.includes('<rect'), 'QR encoder must generate crisp SVG rectangles');

  // Round-trip mathematical verification: decode our generated QR matrix with vendored jsQR!
  const jsqrSrc = await fs.readFile(path.join(ROOT_DIR, 'public', 'vendor', 'jsqr.js'), 'utf8');
  const jsQrMod = { exports: {} };
  new Function('module', 'exports', jsqrSrc)(jsQrMod, jsQrMod.exports);
  const jsQR = jsQrMod.exports;
  const mat = mockWin.PVTotp.encodeQrMatrix(uri);
  const scale = 6;
  const quiet = 4;
  const dim = (mat.length + quiet * 2) * scale;
  const rgba = new Uint8ClampedArray(dim * dim * 4);
  rgba.fill(255);
  for (let r = 0; r < mat.length; r++) {
    for (let c = 0; c < mat.length; c++) {
      if (!mat[r][c]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const py = (r + quiet) * scale + dy;
          const px = (c + quiet) * scale + dx;
          const idx = (py * dim + px) * 4;
          rgba[idx] = 0; rgba[idx + 1] = 0; rgba[idx + 2] = 0; rgba[idx + 3] = 255;
        }
      }
    }
  }
  const decoded = jsQR(rgba, dim, dim);
  assert.ok(decoded && decoded.data === uri, `Generated QR must decode back to exact otpauth URI (got ${decoded?.data})`);

  // Syntax check all frontend JS modules
  for (const jsFile of ['pixel-art.js', 'v2-engine.js', 'storage-client.js', 'app.js']) {
    const code = await fs.readFile(path.join(ROOT_DIR, 'public', jsFile), 'utf8');
    new Function(code);
  }
});

test('PVTotp parses Google Authenticator otpauth-migration:// protobuf payloads and decodes noisy RGBA QR matrices', async () => {
  const v2Src = await fs.readFile(path.join(ROOT_DIR, 'public', 'v2-engine.js'), 'utf8');
  const jsqrSrc = await fs.readFile(path.join(ROOT_DIR, 'public', 'vendor', 'jsqr.js'), 'utf8');
  const jsQrMod = { exports: {} };
  new Function('module', 'exports', jsqrSrc)(jsQrMod, jsQrMod.exports);
  const mockWin = { AudioContext: null, jsQR: jsQrMod.exports };
  new Function('window', 'document', 'crypto', v2Src)(mockWin, { getElementById: () => null }, globalThis.crypto);
  const { PVTotp } = mockWin;

  // Base32 encode <-> decode round-trip with RFC-6238 secret
  const rawSecret = new TextEncoder().encode('12345678901234567890');
  const b32 = PVTotp.base32Encode(rawSecret);
  assert.equal(b32, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.deepEqual([...PVTotp.base32Decode(b32)], [...rawSecret]);

  // Build synthetic Google Authenticator MigrationPayload protobuf with 2 accounts (TOTP SHA1 + unsupported HOTP)
  const encVarint = (n) => {
    const out = [];
    let v = BigInt.asUintN(64, BigInt(n));
    while (v >= 0x80n) {
      out.push(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    out.push(Number(v));
    return out;
  };
  const encBytesField = (field, bytes) => [...encVarint((field << 3) | 2), ...encVarint(bytes.length), ...bytes];
  const encStrField = (field, s) => encBytesField(field, [...new TextEncoder().encode(s)]);
  const encIntField = (field, val) => [...encVarint((field << 3) | 0), ...encVarint(val)];

  const otp1 = [
    ...encBytesField(1, [...rawSecret]),
    ...encStrField(2, 'Google:alice@gmail.com'),
    ...encStrField(3, 'Google'),
    ...encIntField(4, 1), // SHA1
    ...encIntField(5, 1), // 6 digits
    ...encIntField(6, 2)  // TOTP
  ];
  const otp2 = [
    ...encBytesField(1, [...PVTotp.base32Decode('JBSWY3DPEHPK3PXP')]),
    ...encStrField(2, 'bob@gmail.com'),
    ...encStrField(3, 'Google'),
    ...encIntField(4, 1),
    ...encIntField(5, 1),
    ...encIntField(6, 1), // HOTP -> flagged unsupported
    ...encIntField(7, 42)
  ];
  const payloadBytes = new Uint8Array([
    ...encBytesField(1, otp1),
    ...encBytesField(1, otp2),
    ...encIntField(2, 1),   // version
    ...encIntField(3, 2),   // batch_size
    ...encIntField(4, 0),   // batch_index
    ...encIntField(5, -123456) // negative int32 batch_id
  ]);

  const urlSafeB64 = Buffer.from(payloadBytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const migrationUri = `otpauth-migration://offline?data=${urlSafeB64}`;
  assert.equal(PVTotp.isMigrationUri(migrationUri), true);

  const parsed = PVTotp.parseOtpQrPayload(migrationUri);
  assert.equal(parsed.kind, 'migration');
  assert.equal(parsed.batchSize, 2);
  assert.equal(parsed.batchIndex, 0);
  assert.equal(parsed.batchId, -123456);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].email, 'alice@gmail.com');
  assert.equal(parsed.items[0].issuer, 'Google');
  assert.equal(parsed.items[0].secret, b32);
  assert.equal(parsed.items[0].supported, true);
  assert.equal(PVTotp.generateTotp(parsed.items[0].secret, 59 * 1000).code, '287082');
  assert.equal(parsed.items[1].email, 'bob@gmail.com');
  assert.equal(parsed.items[1].type, 'HOTP');
  assert.equal(parsed.items[1].supported, false);

  // Single otpauth:// URI via unified parser
  const singleParsed = PVTotp.parseOtpQrPayload('otpauth://totp/Google:single@gmail.com?secret=JBSWY3DPEHPK3PXP&issuer=Google');
  assert.equal(singleParsed.kind, 'single');
  assert.equal(singleParsed.items[0].email, 'single@gmail.com');
  assert.equal(singleParsed.items[0].secret, 'JBSWY3DPEHPK3PXP');

  // Verify decodeQrFromRgba decodes a QR surrounded by tall screenshot margins & mild JPEG-like gray ringing
  const uri = 'otpauth://totp/Google:dense@gmail.com?secret=JBSWY3DPEHPK3PXP&issuer=Google';
  const mat = PVTotp.encodeQrMatrix(uri);
  const scale = 4;
  const w = 360;
  const h = 720;
  const rgba = new Uint8ClampedArray(w * h * 4);
  rgba.fill(255);
  const qrPx = mat.length * scale;
  const ox = Math.floor((w - qrPx) / 2);
  const oy = Math.floor((h - qrPx) / 2);
  for (let r = 0; r < mat.length; r++) {
    for (let c = 0; c < mat.length; c++) {
      // Simulate gray bleed on white modules adjacent to black modules (luminance ~135)
      const val = mat[r][c] ? 22 : 138;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const idx = ((oy + r * scale + dy) * w + (ox + c * scale + dx)) * 4;
          rgba[idx] = val; rgba[idx + 1] = val; rgba[idx + 2] = val; rgba[idx + 3] = 255;
        }
      }
    }
  }
  const decoded = PVTotp.decodeQrFromRgba(rgba, w, h, jsQrMod.exports);
  assert.equal(decoded, uri);

  // Malformed payloads throw friendly errors
  assert.throws(() => PVTotp.parseOtpMigrationUri('otpauth-migration://offline?data='), /缺少 data/);
  assert.throws(() => PVTotp.parseOtpQrPayload('https://example.com'), /有效的 Google 2FA/);
});

test('V3.0 6 themes persistence, TOTP next-code preview, reverse Google 2FA export, and ISO-18004 v11..v25 QR round-trip', async () => {
  // 1. All 6 themes + themeMode (auto/system/manual) + day/night preferred skins persist through normalizeVaultData
  for (const theme of ['light', 'dark', 'matcha', 'sakura', 'espresso', 'cyber']) {
    const v = normalizeVaultData({ prefs: { theme }, accounts: [] });
    assert.equal(v.prefs.theme, theme);
    assert.equal(v.prefs.themeMode, 'auto');
  }
  const autoPrefs = normalizeVaultData({
    prefs: { theme: 'matcha', themeMode: 'system', lightTheme: 'sakura', darkTheme: 'espresso' },
    accounts: []
  }).prefs;
  assert.equal(autoPrefs.themeMode, 'system');
  assert.equal(autoPrefs.lightTheme, 'sakura');
  assert.equal(autoPrefs.darkTheme, 'espresso');
  const fallbackPrefs = normalizeVaultData({
    prefs: { theme: 'unknown', themeMode: 'bad', lightTheme: 'dark', darkTheme: 'light' },
    accounts: []
  }).prefs;
  assert.equal(fallbackPrefs.theme, 'light');
  assert.equal(fallbackPrefs.themeMode, 'auto');
  assert.equal(fallbackPrefs.lightTheme, 'light');
  assert.equal(fallbackPrefs.darkTheme, 'dark');

  // 2. Load v2-engine.js, pixel-art.js, and vendored jsQR
  const v2Src = await fs.readFile(path.join(ROOT_DIR, 'public', 'v2-engine.js'), 'utf8');
  const paSrc = await fs.readFile(path.join(ROOT_DIR, 'public', 'pixel-art.js'), 'utf8');
  const jsqrSrc = await fs.readFile(path.join(ROOT_DIR, 'public', 'vendor', 'jsqr.js'), 'utf8');
  const jsQrMod = { exports: {} };
  new Function('module', 'exports', jsqrSrc)(jsQrMod, jsQrMod.exports);
  const jsQR = jsQrMod.exports;

  const mockWin = { AudioContext: null, jsQR };
  new Function('window', 'document', 'crypto', v2Src)(mockWin, { getElementById: () => null }, globalThis.crypto);
  new Function('window', paSrc)(mockWin);
  const { PVTotp, PixelArt } = mockWin;

  // Verify all 32 pets have unique IDs, valid SVG renders, and valid RGB tint strings
  assert.equal(PixelArt.AVATAR_META.length, 32);
  const seenIds = new Set();
  for (const av of PixelArt.AVATAR_META) {
    assert.equal(seenIds.has(av.id), false, `duplicate avatar id: ${av.id}`);
    seenIds.add(av.id);
    const tint = PixelArt.getAvatarTint(av.id);
    assert.match(tint, /^\d{1,3},\s*\d{1,3},\s*\d{1,3}$/, `avatar ${av.id} tint must be RGB triple`);
    const svg = PixelArt.renderLivingAvatar(av.id, 'happy');
    assert.ok(svg.startsWith('<svg') && svg.includes('<g class="pet-eye">'), `avatar ${av.id} must render living SVG`);
  }

  // 3. TOTP nextCode matches generateTotp(secret, now + 30s)
  const tNow = PVTotp.generateTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59 * 1000);
  const tNext = PVTotp.generateTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 89 * 1000);
  assert.equal(tNow.code, '287082');
  assert.equal(tNow.nextCode, tNext.code, 'nextCode must equal the exact TOTP code for the next 30s window');
  assert.equal(tNow.nextFormatted, tNext.formatted);

  // 4. Reverse batch export (12 accounts) -> split into 5/batch (3 QRs) and 10/batch (2 QRs)
  const syntheticAccounts = Array.from({ length: 12 }, (_, i) => ({
    id: `acc-${i}`,
    alias: `Account ${i + 1}`,
    email: `user${String(i + 1).padStart(2, '0')}@gmail.com`,
    totpSecret: PVTotp.base32Encode(new Uint8Array(20).map((__, b) => (i * 19 + b * 7 + 3) & 0xff))
  }));

  const batches5 = PVTotp.buildOtpMigrationUris(syntheticAccounts, 5);
  assert.equal(batches5.length, 3);
  assert.equal(batches5[0].accounts.length, 5);
  assert.equal(batches5[2].accounts.length, 2);

  const batches10 = PVTotp.buildOtpMigrationUris(syntheticAccounts, 10);
  assert.equal(batches10.length, 2);
  assert.equal(batches10[0].accounts.length, 10);
  assert.equal(batches10[1].accounts.length, 2);

  // 5. Mathematical ISO-18004 QR Version 13 (5 accs) & Version 21 (10 accs) round-trip via jsQR!
  const rasterizeAndDecode = (uri) => {
    const mat = PVTotp.encodeQrMatrix(uri);
    assert.ok(mat && mat.length >= 21, `encodeQrMatrix must succeed for URI length ${uri.length}`);
    const scale = 4;
    const quiet = 4;
    const dim = (mat.length + quiet * 2) * scale;
    const rgba = new Uint8ClampedArray(dim * dim * 4);
    rgba.fill(255);
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat.length; c++) {
        if (!mat[r][c]) continue;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const idx = (((r + quiet) * scale + dy) * dim + ((c + quiet) * scale + dx)) * 4;
            rgba[idx] = 0; rgba[idx + 1] = 0; rgba[idx + 2] = 0; rgba[idx + 3] = 255;
          }
        }
      }
    }
    const decoded = jsQR(rgba, dim, dim);
    assert.ok(decoded && decoded.data === uri, `jsQR must decode Version ${(mat.length - 17) / 4} QR back identically`);
    return PVTotp.parseOtpMigrationUri(decoded.data);
  };

  // Verify 5-account batch QR (Version ~13-14)
  const back5 = rasterizeAndDecode(batches5[0].uri);
  assert.equal(back5.batchSize, 3);
  assert.equal(back5.batchIndex, 0);
  assert.equal(back5.items.length, 5);
  for (let i = 0; i < 5; i++) {
    assert.equal(back5.items[i].email, syntheticAccounts[i].email);
    assert.equal(back5.items[i].secret, syntheticAccounts[i].totpSecret);
  }

  // Verify 10-account batch QR (Version ~20-21)
  const back10 = rasterizeAndDecode(batches10[0].uri);
  assert.equal(back10.batchSize, 2);
  assert.equal(back10.batchIndex, 0);
  assert.equal(back10.items.length, 10);
  for (let i = 0; i < 10; i++) {
    assert.equal(back10.items[i].email, syntheticAccounts[i].email);
    assert.equal(back10.items[i].secret, syntheticAccounts[i].totpSecret);
  }
});

test('Custom account categories normalize, deduplicate, include orphan account categories, and persist via VaultManager', async () => {
  assert.deepEqual(normalizeCategories(null, []), ['自建号', '购入号', '他人号', '其他']);
  assert.deepEqual(
    normalizeCategories(['  主力号 ', '备用白号', '主力号', ''], [{ category: '旧分组' }]),
    ['主力号', '备用白号', '旧分组']
  );

  const dir = await makeTempDir();
  try {
    const vm = new VaultManager(dir);
    await vm.init();
    const v = await vm.getVault();
    v.prefs.categories = ['AI 主力', '高配购入号', '共享测试号'];
    v.accounts[0].category = 'AI 主力';
    await vm.saveVault(v);

    const vm2 = new VaultManager(dir);
    await vm2.init();
    const reloaded = await vm2.getVault();
    assert.ok(reloaded.prefs.categories.includes('AI 主力'));
    assert.ok(reloaded.prefs.categories.includes('高配购入号'));
    assert.ok(reloaded.prefs.categories.includes('共享测试号'));
    assert.equal(reloaded.accounts[0].category, 'AI 主力');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
