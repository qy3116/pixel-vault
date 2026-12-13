/**
 * PixelVault Core Storage & Encryption Engine
 * Zero third-party dependencies — built purely on Node.js standard library.
 *
 * Security & Reliability Features:
 * - Internal promise-chain write mutex (serialized disk mutations, commit-after-write)
 * - Atomic local JSON persistence (open -> write -> fsync -> close -> retryable rename)
 * - Rolling local backups (data/backups/, keeps latest 12 snapshots; purges plaintext backups upon enabling encryption)
 * - Optional AES-256-GCM (strict 16-byte tag, 12-byte IV) + async PBKDF2-SHA256 (310,000 iters) with Buffer zeroization
 * - Strict schema normalization (including recoveryCodes[] tab/multiline parsing & phone)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { createSampleAccounts } from './sample-data.mjs';

const pbkdf2Async = promisify(crypto.pbkdf2);

const VAULT_SCHEMA_VERSION = 3;
const VALID_THEMES = new Set(['light', 'dark', 'matcha', 'sakura', 'espresso', 'cyber']);
const LIGHT_THEMES = new Set(['light', 'matcha', 'sakura']);
const DARK_THEMES = new Set(['dark', 'espresso', 'cyber']);
const VALID_THEME_MODES = new Set(['auto', 'system', 'manual']);
const VALID_CLIP_CLEAR = new Set([0, 15, 30, 60]);
const PBKDF2_ITERATIONS = 310000;
const PBKDF2_MIN_ITERATIONS = 100000;
const PBKDF2_MAX_ITERATIONS = 2000000;
const PBKDF2_KEYLEN = 32;
const PBKDF2_DIGEST = 'sha256';
const GCM_IV_LEN = 12;
const GCM_TAG_LEN = 16;
const MAX_BACKUPS = 12;
const BACKUP_FILE_RE = /^vault-\d{8}-\d{6}-[0-9a-f]+\.json$/;

const VALID_AVATARS = new Set([
  'cat', 'robot', 'sprout', 'coffee', 'star', 'ghost', 'key', 'crystal',
  'shiba', 'bunny', 'frog', 'panda', 'fox', 'penguin', 'mushroom', 'potion',
  'pikachu', 'kirby', 'mario', 'link', 'pokeball', 'slime', 'yoshi', 'boo',
  'squid', 'gameboy', 'korok', 'fireflower', 'snorlax', 'eevee', 'gengar', 'turnip'
]);
const VALID_STATUS = new Set(['active', 'cooldown', 'attention']);
export const DEFAULT_CATEGORIES = ['自建号', '购入号', '他人号', '其他'];

export function normalizeCategories(rawCategories, accounts = []) {
  const seen = new Set();
  const out = [];
  const add = (val) => {
    const clean = String(val ?? '').trim().slice(0, 24);
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };
  if (Array.isArray(rawCategories) && rawCategories.length) {
    for (const c of rawCategories) {
      if (out.length >= 30) break;
      add(c);
    }
  }
  if (!out.length) {
    for (const c of DEFAULT_CATEGORIES) add(c);
  }
  if (Array.isArray(accounts)) {
    for (const acc of accounts) {
      if (out.length >= 30) break;
      if (acc && acc.category) add(acc.category);
    }
  }
  return out;
}

export class VaultUserError extends Error {
  constructor(message, code = null, statusCode = 400) {
    super(message);
    this.name = 'VaultUserError';
    this.code = code;
    this.statusCode = statusCode;
    this.isUserError = true;
  }
}

function safeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function formatLocalNow() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function normalizeRecoveryCodes(input, existingCodes = []) {
  if (!input) return [];
  const prevByCode = new Map();
  if (Array.isArray(existingCodes)) {
    for (const prev of existingCodes) {
      if (prev && typeof prev === 'object' && prev.code) {
        prevByCode.set(String(prev.code).trim(), prev);
      }
    }
  }

  if (typeof input === 'string') {
    const rawTokens = [];
    for (const chunk of input.split(/[\r\n\t,;，；]+/)) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;
      // Also split multiple 8-digit Google backup codes pasted on one line separated by 2+ spaces
      const subParts = trimmed.split(/\s{2,}/).map((s) => s.trim()).filter(Boolean);
      for (const part of subParts) rawTokens.push(part);
    }
    return rawTokens
      .map((line) => {
        const used = /[\[（(]\s*(?:used|已用|已使用)\s*[\]）)]|已使用|已用|^x\s+/i.test(line);
        const cleaned = line
          .replace(/[\[（(]\s*(?:used|已用|已使用)\s*[\]）)]/gi, '')
          .replace(/已使用|已用|^x\s+/gi, '')
          .replace(/^\d+[\.\)、]\s*/, '')
          .trim();
        if (!cleaned) return null;
        const prev = prevByCode.get(cleaned);
        return {
          code: cleaned,
          used,
          usedAt: used ? (prev && prev.usedAt ? prev.usedAt : formatLocalNow()) : null
        };
      })
      .filter(Boolean);
  }

  if (Array.isArray(input)) {
    return input
      .map((item) => {
        if (typeof item === 'string') {
          const code = item.trim();
          return code ? { code, used: false, usedAt: null } : null;
        }
        if (item && typeof item === 'object') {
          const code = String(item.code ?? '').trim();
          if (!code) return null;
          const used = Boolean(item.used);
          const prev = prevByCode.get(code);
          return {
            code,
            used,
            usedAt: used ? (item.usedAt ? String(item.usedAt) : prev?.usedAt || null) : null
          };
        }
        return null;
      })
      .filter(Boolean);
  }
  return [];
}

export function normalizeLogs(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((l) => l && typeof l === 'object')
    .map((l, idx) => ({
      id: String(l.id || `log-${Date.now()}-${idx}`),
      timestamp: String(l.timestamp || '').trim() || formatLocalNow(),
      actionTag: String(l.actionTag || '其他').trim() || '其他',
      memo: String(l.memo || '').trim()
    }))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function normalizeTags(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[\s,，]+/)
      : [];
  const seen = new Set();
  const out = [];
  for (const raw of arr) {
    const t = String(raw || '').trim();
    if (!t) continue;
    const tag = t.startsWith('#') ? t : `#${t}`;
    if (!seen.has(tag)) {
      seen.add(tag);
      out.push(tag);
    }
  }
  return out;
}

export function normalizeTotpSecret(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return '';
  const match = raw.match(/[?&]secret=([^&#]+)/i);
  const candidate = match ? decodeURIComponent(match[1]) : raw;
  return candidate.toUpperCase().replace(/[^A-Z2-7]/g, '').slice(0, 128);
}

export function normalizeAccount(acc, idx = 0) {
  const logs = normalizeLogs(acc?.logs);
  const rawCount = Number(acc?.loginCount);
  const loginCount = Number.isFinite(rawCount) && rawCount >= 0 ? Math.floor(rawCount) : logs.length;
  const avatar = VALID_AVATARS.has(acc?.avatar) ? acc.avatar : 'cat';
  const status = VALID_STATUS.has(acc?.status) ? acc.status : 'active';
  const baseActivity = {};
  if (acc?.baseActivity && typeof acc.baseActivity === 'object' && !Array.isArray(acc.baseActivity)) {
    for (const [k, v] of Object.entries(acc.baseActivity)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(Number(v)) && Number(v) > 0) {
        baseActivity[k] = Math.floor(Number(v));
      }
    }
  }

  return {
    id: String(acc?.id || `acc-${Date.now()}-${idx}`),
    avatar,
    alias: String(acc?.alias || '未命名账号').trim() || '未命名账号',
    email: String(acc?.email || '').trim(),
    password: String(acc?.password ?? ''),
    phone: String(acc?.phone ?? '').trim(),
    recoveryEmail: String(acc?.recoveryEmail ?? '').trim(),
    totpSecret: normalizeTotpSecret(acc?.totpSecret),
    recoveryCodes: normalizeRecoveryCodes(acc?.recoveryCodes),
    category: String(acc?.category || '自建号').trim() || '自建号',
    status,
    tags: normalizeTags(acc?.tags),
    note: String(acc?.note ?? ''),
    pinned: Boolean(acc?.pinned),
    loginCount,
    baseActivity,
    logs,
    createdAt: String(acc?.createdAt || formatLocalNow()),
    updatedAt: String(acc?.updatedAt || formatLocalNow())
  };
}

export function normalizeVaultData(raw) {
  const accounts = Array.isArray(raw?.accounts)
    ? raw.accounts.map((a, i) => normalizeAccount(a, i))
    : [];
  const prefs = raw?.prefs && typeof raw.prefs === 'object' ? raw.prefs : {};
  const zoomMode = ['auto', '85', '100', '115', '130'].includes(String(prefs.zoomMode))
    ? String(prefs.zoomMode)
    : 'auto';
  const theme = VALID_THEMES.has(String(prefs.theme)) ? String(prefs.theme) : 'light';
  const themeMode = VALID_THEME_MODES.has(String(prefs.themeMode)) ? String(prefs.themeMode) : 'auto';
  const lightTheme = LIGHT_THEMES.has(String(prefs.lightTheme))
    ? String(prefs.lightTheme)
    : (LIGHT_THEMES.has(theme) ? theme : 'light');
  const darkTheme = DARK_THEMES.has(String(prefs.darkTheme))
    ? String(prefs.darkTheme)
    : (DARK_THEMES.has(theme) ? theme : 'dark');
  const rawClip = Number(prefs.clipClearSec);
  const clipClearSec = VALID_CLIP_CLEAR.has(rawClip) ? rawClip : 30;
  const categories = normalizeCategories(prefs.categories, accounts);

  return {
    schemaVersion: VAULT_SCHEMA_VERSION,
    isDemo: Boolean(raw?.isDemo),
    updatedAt: new Date().toISOString(),
    prefs: {
      theme,
      themeMode,
      lightTheme,
      darkTheme,
      zoomMode,
      refract: prefs.refract !== false,
      sfx: prefs.sfx !== false,
      clipClearSec,
      categories
    },
    accounts
  };
}

function validateEnvelopeForDecrypt(envelope) {
  if (!envelope || typeof envelope !== 'object' || envelope.format !== 'pixel-vault-encrypted') {
    throw new VaultUserError('不是有效的加密保险库格式');
  }
  if (envelope.kdf?.algo !== 'PBKDF2' || envelope.kdf?.digest !== PBKDF2_DIGEST) {
    throw new VaultUserError('不支持的密钥派生算法');
  }
  if (envelope.cipher?.algo !== 'aes-256-gcm') {
    throw new VaultUserError('不支持的加密算法');
  }
  const iterations = envelope.kdf?.iterations;
  if (!Number.isInteger(iterations) || iterations < PBKDF2_MIN_ITERATIONS || iterations > PBKDF2_MAX_ITERATIONS) {
    throw new VaultUserError('加密文件迭代参数异常或超出安全范围');
  }
  const salt = Buffer.from(String(envelope.kdf?.salt || ''), 'base64');
  const iv = Buffer.from(String(envelope.cipher?.iv || ''), 'base64');
  const tag = Buffer.from(String(envelope.cipher?.tag || ''), 'base64');
  const ciphertext = Buffer.from(String(envelope.ciphertext || ''), 'base64');
  if (salt.length < 16 || iv.length !== GCM_IV_LEN || tag.length !== GCM_TAG_LEN || ciphertext.length === 0) {
    throw new VaultUserError('主口令错误或加密文件已损坏');
  }
  return { iterations, salt, iv, tag, ciphertext };
}

function sealWithDerivedKey(plainObj, key, salt, iv) {
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, { authTagLength: GCM_TAG_LEN });
  const plaintext = Buffer.from(JSON.stringify(plainObj), 'utf8');
  try {
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return {
      format: 'pixel-vault-encrypted',
      schemaVersion: VAULT_SCHEMA_VERSION,
      kdf: {
        algo: 'PBKDF2',
        digest: PBKDF2_DIGEST,
        iterations: PBKDF2_ITERATIONS,
        salt: salt.toString('base64')
      },
      cipher: {
        algo: 'aes-256-gcm',
        iv: iv.toString('base64'),
        tag: authTag.toString('base64')
      },
      ciphertext: ciphertext.toString('base64'),
      updatedAt: new Date().toISOString()
    };
  } finally {
    plaintext.fill(0);
  }
}

function unsealWithDerivedKey(params, key) {
  let plainBuf = null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, params.iv, { authTagLength: GCM_TAG_LEN });
    decipher.setAuthTag(params.tag);
    plainBuf = Buffer.concat([decipher.update(params.ciphertext), decipher.final()]);
    return normalizeVaultData(JSON.parse(plainBuf.toString('utf8')));
  } catch {
    throw new VaultUserError('主口令错误或加密文件已损坏');
  } finally {
    if (plainBuf) plainBuf.fill(0);
  }
}

export function encryptPayload(plainObj, passcode) {
  if (!passcode || typeof passcode !== 'string' || passcode.length < 4) {
    throw new VaultUserError('主口令长度至少需要 4 位字符');
  }
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(GCM_IV_LEN);
  const key = crypto.pbkdf2Sync(passcode, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST);
  try {
    return sealWithDerivedKey(plainObj, key, salt, iv);
  } finally {
    key.fill(0);
  }
}

export async function encryptPayloadAsync(plainObj, passcode) {
  if (!passcode || typeof passcode !== 'string' || passcode.length < 4) {
    throw new VaultUserError('主口令长度至少需要 4 位字符');
  }
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(GCM_IV_LEN);
  const key = await pbkdf2Async(passcode, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST);
  try {
    return sealWithDerivedKey(plainObj, key, salt, iv);
  } finally {
    key.fill(0);
  }
}

export function decryptPayload(envelope, passcode) {
  if (!passcode || typeof passcode !== 'string') {
    throw new VaultUserError('请输入主口令');
  }
  const params = validateEnvelopeForDecrypt(envelope);
  const key = crypto.pbkdf2Sync(passcode, params.salt, params.iterations, PBKDF2_KEYLEN, PBKDF2_DIGEST);
  try {
    return unsealWithDerivedKey(params, key);
  } finally {
    key.fill(0);
  }
}

export async function decryptPayloadAsync(envelope, passcode) {
  if (!passcode || typeof passcode !== 'string') {
    throw new VaultUserError('请输入主口令');
  }
  const params = validateEnvelopeForDecrypt(envelope);
  const key = await pbkdf2Async(passcode, params.salt, params.iterations, PBKDF2_KEYLEN, PBKDF2_DIGEST);
  try {
    return unsealWithDerivedKey(params, key);
  } finally {
    key.fill(0);
  }
}

async function renameWithRetry(src, dst) {
  const retryable = new Set(['EPERM', 'EBUSY', 'EACCES']);
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await fs.rename(src, dst);
      return;
    } catch (err) {
      if (attempt < 5 && err && retryable.has(err.code)) {
        await new Promise((r) => setTimeout(r, 35 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
}

function mergeTwoAccounts(localAcc, incAcc) {
  const logMap = new Map();
  for (const l of localAcc.logs || []) logMap.set(l.id, l);
  for (const l of incAcc.logs || []) logMap.set(l.id, l);
  const mergedLogs = Array.from(logMap.values()).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return normalizeAccount({
    ...localAcc,
    ...incAcc,
    totpSecret: normalizeTotpSecret(incAcc.totpSecret) || normalizeTotpSecret(localAcc.totpSecret),
    loginCount: Math.max(Number(localAcc.loginCount) || 0, Number(incAcc.loginCount) || 0, mergedLogs.length),
    logs: mergedLogs
  });
}

export class VaultManager {
  constructor(dataDir) {
    this.dataDir = path.resolve(dataDir);
    this.vaultFile = path.join(this.dataDir, 'vault.json');
    this.backupDir = path.join(this.dataDir, 'backups');
    this._passcode = null;
    this._cache = null;
    this._encryptedOnDisk = false;
    this._initialized = false;
    this._lastBackupAt = 0;
    this._opChain = Promise.resolve();
  }

  _withLock(fn) {
    const run = this._opChain.then(fn, fn);
    this._opChain = run.catch(() => {});
    return run;
  }

  async init() {
    return this._withLock(async () => {
      await fs.mkdir(this.dataDir, { recursive: true });
      await fs.mkdir(this.backupDir, { recursive: true });

      try {
        const rawText = await fs.readFile(this.vaultFile, 'utf8');
        const parsed = JSON.parse(rawText);
        if (parsed && parsed.format === 'pixel-vault-encrypted') {
          this._encryptedOnDisk = true;
          this._cache = null;
          this._passcode = null;
        } else {
          this._encryptedOnDisk = false;
          this._cache = normalizeVaultData(parsed);
        }
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          const initial = normalizeVaultData({
            isDemo: true,
            prefs: { theme: 'light', zoomMode: 'auto' },
            accounts: createSampleAccounts()
          });
          await this._writeDiskAtomic(initial, { skipBackup: true });
          this._encryptedOnDisk = false;
          this._cache = initial;
        } else {
          throw err;
        }
      }
      this._initialized = true;
      return this._buildStatus();
    });
  }

  async _ensureInitUnlocked() {
    if (!this._initialized) {
      await this.init();
    }
  }

  async _buildStatus() {
    const backups = await this.listBackups();
    return {
      encrypted: this._encryptedOnDisk,
      locked: this._encryptedOnDisk && !this._cache,
      dataDir: this.dataDir,
      vaultFile: this.vaultFile,
      backupCount: backups.length,
      accountCount: this._cache ? this._cache.accounts.length : null,
      isDemo: this._cache ? Boolean(this._cache.isDemo) : false,
      schemaVersion: VAULT_SCHEMA_VERSION
    };
  }

  async getStatus() {
    await this._ensureInitUnlocked();
    return this._buildStatus();
  }

  async getVault() {
    await this._ensureInitUnlocked();
    if (this._encryptedOnDisk && !this._cache) {
      throw new VaultUserError('保险库已锁定，请先输入主口令解锁', 'VAULT_LOCKED', 423);
    }
    return structuredClone(this._cache);
  }

  async saveVault(nextData, opts = {}) {
    await this._ensureInitUnlocked();
    return this._withLock(async () => {
      if (this._encryptedOnDisk && !this._cache) {
        throw new VaultUserError('保险库已锁定，无法保存', 'VAULT_LOCKED', 423);
      }
      const normalized = normalizeVaultData(nextData);
      const payloadToWrite = this._encryptedOnDisk
        ? await encryptPayloadAsync(normalized, this._passcode)
        : normalized;
      await this._writeDiskAtomic(payloadToWrite, opts);
      this._cache = normalized;
      return structuredClone(this._cache);
    });
  }

  async unlock(passcode) {
    await this._ensureInitUnlocked();
    return this._withLock(async () => {
      if (!this._encryptedOnDisk) {
        return structuredClone(this._cache);
      }
      const rawText = await fs.readFile(this.vaultFile, 'utf8');
      const envelope = JSON.parse(rawText);
      const decrypted = await decryptPayloadAsync(envelope, passcode);
      this._passcode = passcode;
      this._cache = decrypted;
      return structuredClone(this._cache);
    });
  }

  async lock() {
    await this._ensureInitUnlocked();
    return this._withLock(async () => {
      if (!this._encryptedOnDisk) {
        throw new VaultUserError('当前未开启主口令加密，请先设置主口令');
      }
      this._passcode = null;
      this._cache = null;
      return this._buildStatus();
    });
  }

  async setPasscode(newPasscode, currentPasscode = null) {
    await this._ensureInitUnlocked();
    return this._withLock(async () => {
      if (!newPasscode || typeof newPasscode !== 'string' || newPasscode.length < 4) {
        throw new VaultUserError('主口令至少需要 4 位字符');
      }
      const wasEncrypted = this._encryptedOnDisk;
      let targetCache = this._cache;

      if (wasEncrypted) {
        if (typeof currentPasscode !== 'string' || currentPasscode.length === 0) {
          throw new VaultUserError('修改主口令必须先验证当前主口令');
        }
        if (!targetCache) {
          const rawText = await fs.readFile(this.vaultFile, 'utf8');
          targetCache = await decryptPayloadAsync(JSON.parse(rawText), currentPasscode);
        } else if (!safeEqualStrings(currentPasscode, this._passcode)) {
          throw new VaultUserError('当前主口令不正确');
        }
      }

      const envelope = await encryptPayloadAsync(targetCache, newPasscode);
      // CRITICAL: When transitioning from plaintext -> encrypted, NEVER snapshot plaintext vault into backups/
      // and purge any prior plaintext rolling backups so no plaintext credentials remain on disk.
      await this._writeDiskAtomic(envelope, {
        skipBackup: !wasEncrypted,
        forceBackup: wasEncrypted
      });
      if (!wasEncrypted) {
        await this._purgePlaintextBackups();
      }
      this._encryptedOnDisk = true;
      this._passcode = newPasscode;
      this._cache = targetCache;
      return this._buildStatus();
    });
  }

  async disablePasscode(currentPasscode) {
    await this._ensureInitUnlocked();
    return this._withLock(async () => {
      if (!this._encryptedOnDisk) {
        return this._buildStatus();
      }
      if (typeof currentPasscode !== 'string' || currentPasscode.length === 0) {
        throw new VaultUserError('关闭加密必须先验证当前主口令');
      }
      let targetCache = this._cache;
      if (!targetCache) {
        const rawText = await fs.readFile(this.vaultFile, 'utf8');
        targetCache = await decryptPayloadAsync(JSON.parse(rawText), currentPasscode);
      } else if (!safeEqualStrings(currentPasscode, this._passcode)) {
        throw new VaultUserError('当前主口令不正确');
      }

      await this._writeDiskAtomic(targetCache, { forceBackup: true });
      this._encryptedOnDisk = false;
      this._passcode = null;
      this._cache = targetCache;
      return this._buildStatus();
    });
  }

  async exportBundle({ encrypted = false, passcode = '' } = {}) {
    const data = await this.getVault();
    if (encrypted) {
      const secret = passcode || this._passcode;
      if (!secret || secret.length < 4) {
        throw new VaultUserError('导出加密备份需要至少 4 位加密口令');
      }
      const sealed = await encryptPayloadAsync(data, secret);
      return {
        filename: `pixel-vault-backup-${formatFileStamp()}.pvault`,
        content: JSON.stringify(sealed, null, 2)
      };
    }
    return {
      filename: `pixel-vault-backup-${formatFileStamp()}.json`,
      content: JSON.stringify({ ...data, format: 'pixel-vault-plain' }, null, 2)
    };
  }

  async importBundle(rawContent, { mode = 'replace', passcode = '' } = {}) {
    await this._ensureInitUnlocked();
    if (mode !== 'merge' && mode !== 'replace') {
      throw new VaultUserError('不支持的导入模式，仅支持 merge 或 replace');
    }
    return this._withLock(async () => {
      if (this._encryptedOnDisk && !this._cache) {
        throw new VaultUserError('请先解锁当前保险库后再导入备份', 'VAULT_LOCKED', 423);
      }
      let parsed;
      try {
        parsed = typeof rawContent === 'string' ? JSON.parse(rawContent) : rawContent;
      } catch {
        throw new VaultUserError('备份文件不是有效的 JSON 格式');
      }

      let incoming;
      if (parsed && parsed.format === 'pixel-vault-encrypted') {
        incoming = await decryptPayloadAsync(parsed, passcode);
      } else if (parsed && Array.isArray(parsed.accounts)) {
        incoming = normalizeVaultData({ ...parsed, isDemo: false });
      } else {
        throw new VaultUserError('无法识别的备份结构（缺少 accounts 列表）');
      }

      let nextState;
      if (mode === 'merge') {
        const existing = this._cache ? structuredClone(this._cache) : normalizeVaultData({});
        const byId = new Map(existing.accounts.map((a) => [a.id, a]));
        const byEmail = new Map();
        for (const a of existing.accounts) {
          if (a.email) byEmail.set(a.email.toLowerCase(), a.id);
        }

        for (const acc of incoming.accounts) {
          const emailKey = acc.email ? acc.email.toLowerCase() : '';
          if (byId.has(acc.id)) {
            const prev = byId.get(acc.id);
            if (prev.email && acc.email && prev.email.toLowerCase() !== emailKey) {
              const copy = { ...acc, id: `acc-${Date.now()}-${crypto.randomBytes(2).toString('hex')}` };
              byId.set(copy.id, copy);
              if (emailKey) byEmail.set(emailKey, copy.id);
            } else {
              byId.set(acc.id, mergeTwoAccounts(prev, acc));
            }
          } else if (emailKey && byEmail.has(emailKey)) {
            const existingId = byEmail.get(emailKey);
            byId.set(existingId, mergeTwoAccounts(byId.get(existingId), { ...acc, id: existingId }));
          } else {
            byId.set(acc.id, acc);
            if (emailKey) byEmail.set(emailKey, acc.id);
          }
        }
        nextState = normalizeVaultData({
          ...existing,
          isDemo: false,
          accounts: Array.from(byId.values())
        });
      } else {
        nextState = normalizeVaultData({ ...incoming, isDemo: false });
      }

      const payloadToWrite = this._encryptedOnDisk
        ? await encryptPayloadAsync(nextState, this._passcode)
        : nextState;
      await this._writeDiskAtomic(payloadToWrite, { forceBackup: true });
      this._cache = nextState;
      return structuredClone(this._cache);
    });
  }

  async loadSampleData() {
    await this._ensureInitUnlocked();
    return this._withLock(async () => {
      if (this._encryptedOnDisk && !this._cache) {
        throw new VaultUserError('请先解锁保险库', 'VAULT_LOCKED', 423);
      }
      const prefs = this._cache?.prefs || { theme: 'light', zoomMode: 'auto' };
      const nextState = normalizeVaultData({
        isDemo: true,
        prefs,
        accounts: createSampleAccounts()
      });
      const payloadToWrite = this._encryptedOnDisk
        ? await encryptPayloadAsync(nextState, this._passcode)
        : nextState;
      await this._writeDiskAtomic(payloadToWrite, { forceBackup: true });
      this._cache = nextState;
      return structuredClone(this._cache);
    });
  }

  async clearAllAccounts() {
    await this._ensureInitUnlocked();
    return this._withLock(async () => {
      if (this._encryptedOnDisk && !this._cache) {
        throw new VaultUserError('请先解锁保险库', 'VAULT_LOCKED', 423);
      }
      const prefs = this._cache?.prefs || { theme: 'light', zoomMode: 'auto' };
      const nextState = normalizeVaultData({
        isDemo: false,
        prefs,
        accounts: []
      });
      const payloadToWrite = this._encryptedOnDisk
        ? await encryptPayloadAsync(nextState, this._passcode)
        : nextState;
      await this._writeDiskAtomic(payloadToWrite, { forceBackup: true });
      this._cache = nextState;
      return structuredClone(this._cache);
    });
  }

  async listBackups() {
    try {
      const entries = await fs.readdir(this.backupDir);
      return entries
        .filter((f) => BACKUP_FILE_RE.test(f))
        .sort()
        .reverse();
    } catch {
      return [];
    }
  }

  async _purgePlaintextBackups() {
    const files = await this.listBackups();
    for (const f of files) {
      const full = path.join(this.backupDir, f);
      try {
        const text = await fs.readFile(full, 'utf8');
        const parsed = JSON.parse(text);
        if (!parsed || parsed.format !== 'pixel-vault-encrypted') {
          await fs.unlink(full);
        }
      } catch {
        // Remove unreadable legacy snapshot as well when encrypting
        await fs.unlink(full).catch(() => {});
      }
    }
  }

  async _writeDiskAtomic(payloadObj, { skipBackup = false, forceBackup = false } = {}) {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.mkdir(this.backupDir, { recursive: true });

    if (!skipBackup) {
      const now = Date.now();
      if (forceBackup || now - this._lastBackupAt > 60000) {
        try {
          const prevContent = await fs.readFile(this.vaultFile, 'utf8');
          const bakName = `vault-${formatFileStamp()}-${crypto.randomBytes(2).toString('hex')}.json`;
          await fs.writeFile(path.join(this.backupDir, bakName), prevContent, { encoding: 'utf8', mode: 0o600 });
          this._lastBackupAt = now;
          await this._pruneBackups();
        } catch (err) {
          if (!err || err.code !== 'ENOENT') {
            console.warn('[PixelVault] backup skipped:', err?.message);
          }
        }
      }
    }

    const tmpFile = `${this.vaultFile}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    const serialized = JSON.stringify(payloadObj, null, 2);
    let fh = null;
    try {
      fh = await fs.open(tmpFile, 'w', 0o600);
      await fh.writeFile(serialized, 'utf8');
      await fh.sync();
      await fh.close();
      fh = null;
      await renameWithRetry(tmpFile, this.vaultFile);
    } catch (err) {
      if (fh) await fh.close().catch(() => {});
      await fs.unlink(tmpFile).catch(() => {});
      throw err;
    }
  }

  async _pruneBackups() {
    const files = await this.listBackups();
    if (files.length <= MAX_BACKUPS) return;
    const toDelete = files.slice(MAX_BACKUPS);
    await Promise.all(
      toDelete.map((f) => fs.unlink(path.join(this.backupDir, f)).catch(() => {}))
    );
  }
}

function formatFileStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
