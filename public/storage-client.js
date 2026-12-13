/**
 * PixelVault Unified Storage Bridge
 * Seamlessly supports:
 *   1. Electron Standalone Desktop Edition (window.pixelVaultDesktop IPC)
 *   2. Lightweight Local Desktop Window Edition (127.0.0.1 HTTP API with per-session X-PV-Token)
 *   3. Direct File/Browser Fallback (localStorage) with schema normalization & merge support
 */
(function (global) {
  'use strict';

  const LOCAL_FALLBACK_KEY = 'pixel_vault_browser_fallback_v2';
  const VALID_AVATARS = new Set([
    'cat', 'robot', 'sprout', 'coffee', 'star', 'ghost', 'key', 'crystal',
    'shiba', 'bunny', 'frog', 'panda', 'fox', 'penguin', 'mushroom', 'potion',
    'pikachu', 'kirby', 'mario', 'link', 'pokeball', 'slime', 'yoshi', 'boo',
    'squid', 'gameboy', 'korok', 'fireflower', 'snorlax', 'eevee', 'gengar', 'turnip'
  ]);
  const VALID_STATUS = new Set(['active', 'cooldown', 'attention']);

  function getSessionToken() {
    const meta = document.querySelector('meta[name="pv-token"]');
    const val = meta ? meta.getAttribute('content') : '';
    if (!val || val === '__PV_SESSION_TOKEN__') return '';
    return val;
  }

  const isElectron = Boolean(global.pixelVaultDesktop && global.pixelVaultDesktop.isElectron);
  const token = getSessionToken();
  const isLocalServer = !isElectron && Boolean(token);

  async function apiFetch(endpoint, opts) {
    const options = opts || {};
    const headers = Object.assign(
      { 'X-PV-Token': token },
      options.body ? { 'Content-Type': 'application/json' } : {},
      options.headers || {}
    );
    const res = await fetch(endpoint, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: 'no-store'
    });
    const payload = await res.json().catch(() => ({ ok: false, error: `请求失败 (${res.status})` }));
    if (!res.ok || !payload.ok) {
      const err = new Error(payload.error || `请求失败 (${res.status})`);
      err.code = payload.code || null;
      err.status = res.status;
      throw err;
    }
    return payload;
  }

  async function unwrapElectron(promise) {
    const res = await promise;
    if (!res || !res.ok) {
      const err = new Error((res && res.error) || '本地桌面操作失败');
      err.code = (res && res.code) || null;
      throw err;
    }
    return res;
  }

  function normalizeFallbackAccount(acc, idx) {
    const logs = Array.isArray(acc && acc.logs)
      ? acc.logs
          .filter((l) => l && typeof l === 'object')
          .map((l, i) => ({
            id: String(l.id || `log-${Date.now()}-${i}`),
            timestamp: String(l.timestamp || ''),
            actionTag: String(l.actionTag || '其他'),
            memo: String(l.memo || '')
          }))
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      : [];
    const codes = Array.isArray(acc && acc.recoveryCodes)
      ? acc.recoveryCodes
          .map((c) => {
            if (typeof c === 'string') return { code: c.trim(), used: false, usedAt: null };
            if (c && typeof c === 'object' && c.code) {
              return { code: String(c.code).trim(), used: Boolean(c.used), usedAt: c.usedAt || null };
            }
            return null;
          })
          .filter(Boolean)
      : [];
    const rawCount = Number(acc && acc.loginCount);
    const loginCount = Number.isFinite(rawCount) && rawCount >= 0 ? Math.floor(rawCount) : logs.length;
    return {
      id: String((acc && acc.id) || `acc-${Date.now()}-${idx}`),
      avatar: VALID_AVATARS.has(acc && acc.avatar) ? acc.avatar : 'cat',
      alias: String((acc && acc.alias) || '未命名账号'),
      email: String((acc && acc.email) || ''),
      password: String((acc && acc.password) || ''),
      phone: String((acc && acc.phone) || ''),
      recoveryEmail: String((acc && acc.recoveryEmail) || ''),
      totpSecret: String((acc && acc.totpSecret) || '').toUpperCase().replace(/[^A-Z2-7]/g, '').slice(0, 128),
      recoveryCodes: codes,
      category: String((acc && acc.category) || '自建号'),
      status: VALID_STATUS.has(acc && acc.status) ? acc.status : 'active',
      tags: Array.isArray(acc && acc.tags) ? acc.tags.map((t) => String(t)) : [],
      note: String((acc && acc.note) || ''),
      pinned: Boolean(acc && acc.pinned),
      loginCount,
      baseActivity: acc && acc.baseActivity && typeof acc.baseActivity === 'object' ? acc.baseActivity : {},
      logs
    };
  }

  function loadFallbackLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          schemaVersion: 3,
          isDemo: Boolean(parsed.isDemo),
          prefs: Object.assign(
            { theme: 'light', themeMode: 'auto', lightTheme: 'light', darkTheme: 'dark', zoomMode: 'auto', refract: true, sfx: true, clipClearSec: 30, categories: ['自建号', '购入号', '他人号', '其他'] },
            parsed.prefs || {}
          ),
          accounts: Array.isArray(parsed.accounts) ? parsed.accounts.map(normalizeFallbackAccount) : []
        };
      }
    } catch (_) {}
    return {
      schemaVersion: 3,
      isDemo: false,
      prefs: { theme: 'light', themeMode: 'auto', lightTheme: 'light', darkTheme: 'dark', zoomMode: 'auto', refract: true, sfx: true, clipClearSec: 30, categories: ['自建号', '购入号', '他人号', '其他'] },
      accounts: []
    };
  }

  function saveFallbackLocal(data) {
    const normalized = {
      schemaVersion: 3,
      isDemo: Boolean(data && data.isDemo),
      prefs: Object.assign(
        { theme: 'light', themeMode: 'auto', lightTheme: 'light', darkTheme: 'dark', zoomMode: 'auto', refract: true, sfx: true, clipClearSec: 30, categories: ['自建号', '购入号', '他人号', '其他'] },
        (data && data.prefs) || {}
      ),
      accounts: Array.isArray(data && data.accounts) ? data.accounts.map(normalizeFallbackAccount) : []
    };
    try {
      localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(normalized));
    } catch (_) {}
    return normalized;
  }

  const StorageClient = {
    getMode() {
      if (isElectron) return 'electron';
      if (isLocalServer) return 'local-server';
      return 'browser-fallback';
    },

    async getStatus() {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.getStatus());
      if (isLocalServer) return apiFetch('/api/status');
      const d = loadFallbackLocal();
      return {
        ok: true,
        mode: 'browser-fallback',
        status: {
          encrypted: false,
          locked: false,
          dataDir: '浏览器 localStorage',
          vaultFile: LOCAL_FALLBACK_KEY,
          backupCount: 0,
          accountCount: d.accounts.length,
          isDemo: Boolean(d.isDemo),
          schemaVersion: 2
        }
      };
    },

    async getVault() {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.getVault());
      if (isLocalServer) return apiFetch('/api/vault');
      return { ok: true, data: loadFallbackLocal() };
    },

    async saveVault(data) {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.saveVault(data));
      if (isLocalServer) return apiFetch('/api/vault', { method: 'PUT', body: { data } });
      const saved = saveFallbackLocal(data);
      const st = await this.getStatus();
      return { ok: true, data: saved, status: st.status };
    },

    async unlock(passcode) {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.unlock(passcode));
      if (isLocalServer) return apiFetch('/api/unlock', { method: 'POST', body: { passcode } });
      return this.getVault();
    },

    async lock() {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.lock());
      if (isLocalServer) return apiFetch('/api/lock', { method: 'POST' });
      throw new Error('纯静态预览模式不支持磁盘加密锁定，请通过启动脚本或桌面软件版运行');
    },

    async setPasscode(newPasscode, currentPasscode) {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.setPasscode(newPasscode, currentPasscode));
      if (isLocalServer) {
        return apiFetch('/api/passcode/set', { method: 'POST', body: { newPasscode, currentPasscode } });
      }
      throw new Error('请通过轻量桌面窗口版或 Electron 桌面软件版设置本地加密口令');
    },

    async disablePasscode(currentPasscode) {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.disablePasscode(currentPasscode));
      if (isLocalServer) {
        return apiFetch('/api/passcode/disable', { method: 'POST', body: { currentPasscode } });
      }
      throw new Error('当前模式未启用磁盘加密');
    },

    async exportBundle(opts) {
      if (isElectron) {
        return unwrapElectron(global.pixelVaultDesktop.exportBundle(Object.assign({ nativeSave: true }, opts)));
      }
      if (isLocalServer) return apiFetch('/api/export', { method: 'POST', body: opts || {} });
      if (opts && opts.encrypted) {
        throw new Error('纯静态模式不支持导出加密 .pvault，请通过启动脚本或桌面软件版运行');
      }
      const data = loadFallbackLocal();
      return {
        ok: true,
        filename: `pixel-vault-backup-${new Date().toISOString().slice(0, 10)}.json`,
        content: JSON.stringify(Object.assign({ format: 'pixel-vault-plain' }, data), null, 2)
      };
    },

    async importBundle(content, mode, passcode) {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.importBundle(content, mode, passcode));
      if (isLocalServer) {
        return apiFetch('/api/import', { method: 'POST', body: { content, mode, passcode } });
      }
      let parsed;
      try {
        parsed = JSON.parse(content);
      } catch {
        throw new Error('备份文件不是有效的 JSON 格式');
      }
      if (parsed && parsed.format === 'pixel-vault-encrypted') {
        throw new Error('纯静态浏览器模式无法解密 .pvault 加密备份，请通过轻量桌面窗口版或 Electron 桌面版导入');
      }
      if (!parsed || !Array.isArray(parsed.accounts)) throw new Error('无效备份文件（缺少 accounts 列表）');
      const incoming = parsed.accounts.map(normalizeFallbackAccount);
      let nextAccounts = incoming;
      if (mode === 'merge') {
        const cur = loadFallbackLocal();
        const byId = new Map(cur.accounts.map((a) => [a.id, a]));
        for (const acc of incoming) byId.set(acc.id, acc);
        nextAccounts = Array.from(byId.values());
      }
      const saved = saveFallbackLocal(Object.assign({}, loadFallbackLocal(), { isDemo: false, accounts: nextAccounts }));
      const st = await this.getStatus();
      return { ok: true, data: saved, status: st.status };
    },

    async loadSample() {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.loadSample());
      if (isLocalServer) return apiFetch('/api/sample/load', { method: 'POST' });
      throw new Error('请通过启动脚本运行以加载内置示例');
    },

    async clearVault() {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.clearVault());
      if (isLocalServer) return apiFetch('/api/vault/clear', { method: 'POST' });
      const cur = loadFallbackLocal();
      cur.accounts = [];
      cur.isDemo = false;
      saveFallbackLocal(cur);
      const st = await this.getStatus();
      return { ok: true, data: cur, status: st.status };
    },

    async openDataDir() {
      if (isElectron) return unwrapElectron(global.pixelVaultDesktop.openDataDir());
      if (isLocalServer) return apiFetch('/api/open-data-dir', { method: 'POST' });
      throw new Error('当前运行在浏览器 localStorage 模式');
    },

    async clearClipboard(expectedText) {
      if (isElectron && typeof global.pixelVaultDesktop.clearClipboard === 'function') {
        try {
          await global.pixelVaultDesktop.clearClipboard(expectedText || '');
          return true;
        } catch (_) {}
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText('');
          return true;
        }
      } catch (_) {}
      return false;
    }
  };

  global.StorageClient = StorageClient;
})(window);
