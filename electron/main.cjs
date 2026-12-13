/**
 * PixelVault Electron Main Process (Standalone Desktop Software Edition)
 * Runs shared/vault-core.mjs directly in-process via hardened IPC — zero HTTP port exposed.
 */

const { app, BrowserWindow, ipcMain, dialog, shell, session, Menu, clipboard } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

// Keep userData directory identical across dev (`npm run desktop`) and packaged `.exe`
app.setName('PixelVault');

const INDEX_FILE = path.join(__dirname, '..', 'public', 'index.html');
const INDEX_URL = pathToFileURL(INDEX_FILE).href;
const OFFLINE_CSP =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';";

let mainWindow = null;
let vault = null;

// Enforce single instance to prevent two Electron processes racing on the same vault.json
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

function resolveDataDir() {
  if (process.env.PIXEL_VAULT_DATA_DIR) {
    return process.env.PIXEL_VAULT_DATA_DIR;
  }
  if (process.env.PIXEL_VAULT_PORTABLE === '1' || process.env.PORTABLE_EXECUTABLE_DIR) {
    const base = process.env.PORTABLE_EXECUTABLE_DIR || path.resolve(__dirname, '..');
    return path.join(base, 'PixelVault-Data');
  }
  return path.join(app.getPath('userData'), 'vault-data');
}

async function initVault() {
  const coreUrl = pathToFileURL(path.join(__dirname, '..', 'shared', 'vault-core.mjs')).href;
  const { VaultManager } = await import(coreUrl);
  vault = new VaultManager(resolveDataDir());
  await vault.init();
}

function isTrustedSender(event) {
  const frameUrl = event?.senderFrame?.url || '';
  return frameUrl === INDEX_URL || frameUrl.startsWith(`${INDEX_URL}?`) || frameUrl.startsWith(`${INDEX_URL}#`);
}

function createWindow() {
  const iconPng = path.join(__dirname, 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 740,
    minHeight: 540,
    title: 'PIXEL VAULT V2.0 · 软萌像素手账',
    backgroundColor: '#f7f4ee',
    autoHideMenuBar: true,
    icon: iconPng,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  // Block drag-and-drop HTML navigation or external redirects inside the app window
  mainWindow.webContents.on('will-navigate', (event, navUrl) => {
    if (navUrl !== INDEX_URL) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.loadFile(INDEX_FILE);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpc() {
  const safeHandle = (channel, handler) => {
    ipcMain.handle(channel, async (event, ...args) => {
      try {
        if (!isTrustedSender(event)) {
          return { ok: false, error: '未授权的渲染器上下文', code: 'UNTRUSTED_SENDER' };
        }
        const result = await handler(event, ...args);
        return { ok: true, ...result };
      } catch (err) {
        return { ok: false, error: err?.message || '操作失败', code: err?.code || null };
      }
    });
  };

  safeHandle('pv:status', async () => ({ mode: 'electron', status: await vault.getStatus() }));
  safeHandle('pv:getVault', async () => ({ data: await vault.getVault() }));
  safeHandle('pv:saveVault', async (_e, nextData) => ({
    data: await vault.saveVault(nextData),
    status: await vault.getStatus()
  }));
  safeHandle('pv:unlock', async (_e, passcode) => ({
    data: await vault.unlock(passcode),
    status: await vault.getStatus()
  }));
  safeHandle('pv:lock', async () => ({ status: await vault.lock() }));
  safeHandle('pv:setPasscode', async (_e, opts = {}) => ({
    status: await vault.setPasscode(opts.newPasscode, opts.currentPasscode ?? null)
  }));
  safeHandle('pv:disablePasscode', async (_e, currentPasscode) => ({
    status: await vault.disablePasscode(currentPasscode)
  }));
  safeHandle('pv:loadSample', async () => ({
    data: await vault.loadSampleData(),
    status: await vault.getStatus()
  }));
  safeHandle('pv:clearVault', async () => ({
    data: await vault.clearAllAccounts(),
    status: await vault.getStatus()
  }));
  safeHandle('pv:listBackups', async () => ({
    backups: await vault.listBackups(),
    dataDir: vault.dataDir
  }));
  safeHandle('pv:openDataDir', async () => {
    const errMsg = await shell.openPath(vault.dataDir);
    if (errMsg) {
      throw new Error(`无法打开数据目录：${errMsg}`);
    }
    return { dataDir: vault.dataDir };
  });

  safeHandle('pv:exportBundle', async (_e, opts = {}) => {
    const bundle = await vault.exportBundle(opts || {});
    if (opts && opts.nativeSave && mainWindow) {
      const ext = bundle.filename.endsWith('.pvault') ? 'pvault' : 'json';
      const picked = await dialog.showSaveDialog(mainWindow, {
        title: '导出 PixelVault 本地备份',
        defaultPath: bundle.filename,
        filters: [
          ext === 'pvault'
            ? { name: 'PixelVault 加密备份 (*.pvault)', extensions: ['pvault'] }
            : { name: 'JSON 明文备份 (*.json)', extensions: ['json'] }
        ]
      });
      if (picked.canceled || !picked.filePath) {
        return { canceled: true };
      }
      await fs.writeFile(picked.filePath, bundle.content, { encoding: 'utf8', mode: 0o600 });
      return { savedPath: picked.filePath, filename: path.basename(picked.filePath) };
    }
    return bundle;
  });

  safeHandle('pv:importBundle', async (_e, opts = {}) => ({
    data: await vault.importBundle(opts.content, { mode: opts.mode, passcode: opts.passcode }),
    status: await vault.getStatus()
  }));

  safeHandle('pv:clearClipboard', async (_e, expectedText) => {
    const current = clipboard.readText();
    if (!expectedText || current === expectedText) {
      clipboard.clear();
      return { cleared: true };
    }
    return { cleared: false };
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

if (gotLock) {
  app
    .whenReady()
    .then(async () => {
      Menu.setApplicationMenu(null);

      session.defaultSession.webRequest.onHeadersReceived({ urls: ['file://*/*'] }, (details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [OFFLINE_CSP]
          }
        });
      });

      await initVault();
      registerIpc();
      createWindow();

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          createWindow();
        }
      });
    })
    .catch((err) => {
      console.error('[PixelVault] Desktop startup failed:', err);
      dialog.showErrorBox(
        'PixelVault 启动失败',
        `初始化本地保险库时出错：\n${err?.message || err}\n\n请检查数据目录读写权限或从 backups 文件夹恢复。`
      );
      app.quit();
    });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
