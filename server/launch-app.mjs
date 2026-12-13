/**
 * PixelVault Lightweight Local Desktop Window Launcher
 * - Single-instance aware via lockfile (re-opens existing live instance instead of breaking it)
 * - Launches Edge or Chrome in dedicated `--app=` desktop window mode with background-mode disabled
 * - Cleans up child browser & server gracefully on exit
 */

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createVaultServer } from './index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function findChromiumBrowser() {
  const candidates = [];
  if (process.platform === 'win32') {
    const pf = process.env['ProgramFiles'] || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env['LocalAppData'] || path.join(os.homedir(), 'AppData', 'Local');
    candidates.push(
      path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(local, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(local, 'Chromium', 'Application', 'chrome.exe'),
      path.join(local, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge'
    );
  }
  return candidates.find((p) => {
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  }) || null;
}

function openFallbackUrl(url) {
  if (process.platform === 'win32') {
    spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
  }
}

async function checkExistingInstance(lockFile) {
  try {
    const raw = await fsp.readFile(lockFile, 'utf8');
    const info = JSON.parse(raw);
    if (!info || !info.url) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 900);
    try {
      const res = await fetch(`${info.url}/api/health`, { signal: ctrl.signal });
      if (res.ok) {
        const json = await res.json();
        if (json && json.ok && json.app === 'pixel-vault') return info;
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {}
  return null;
}

function launchAppWindow(browserPath, url, profileDir) {
  fs.mkdirSync(profileDir, { recursive: true });
  const args = [
    `--app=${url}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1280,820',
    '--new-window',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-mode',
    '--disable-extensions',
    '--disable-features=Translate'
  ];
  return spawn(browserPath, args, { stdio: 'ignore' });
}

async function main() {
  const noBrowser = process.argv.includes('--no-open');
  const dataDir = process.env.PIXEL_VAULT_DATA_DIR || path.join(ROOT_DIR, 'data');
  const lockFile = path.join(dataDir, '.pixelvault-instance.json');
  const profileDir = path.join(ROOT_DIR, '.pixelvault-browser-profile');

  // If another instance is already running for this vault, open a window pointing at it and exit cleanly
  const existing = await checkExistingInstance(lockFile);
  if (existing) {
    console.log(`[PixelVault] 检测到已有运行实例 (${existing.url})，直接打开窗口...`);
    if (!noBrowser) {
      const browserPath = findChromiumBrowser();
      if (browserPath) {
        launchAppWindow(browserPath, existing.url, profileDir).unref();
      } else {
        openFallbackUrl(existing.url);
      }
    }
    return;
  }

  const instance = await createVaultServer({ dataDir });
  await fsp.mkdir(dataDir, { recursive: true });
  await fsp.writeFile(
    lockFile,
    JSON.stringify({ pid: process.pid, port: instance.port, url: instance.url, startedAt: new Date().toISOString() }),
    'utf8'
  );

  let browserChild = null;
  let shuttingDown = false;

  const cleanup = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (browserChild && !browserChild.killed) {
      try { browserChild.kill(); } catch {}
    }
    await fsp.unlink(lockFile).catch(() => {});
    await instance.close();
  };

  console.log(`[PixelVault] 轻量本地桌面窗口服务已就绪: ${instance.url}`);
  console.log(`[PixelVault] 本地数据目录: ${instance.vault.dataDir}`);

  if (!noBrowser) {
    const browserPath = findChromiumBrowser();
    if (browserPath) {
      console.log(`[PixelVault] 正在以独立桌面窗口模式启动: ${path.basename(browserPath)}`);
      const launchedAt = Date.now();
      browserChild = launchAppWindow(browserPath, instance.url, profileDir);
      browserChild.on('exit', async () => {
        const elapsed = Date.now() - launchedAt;
        // If Chromium handed off to an already-open profile window in <1.8s, keep server running cleanly
        if (elapsed < 1800) {
          console.log('[PixelVault] 浏览器已复用现有窗口，后台本地服务持续运行中（按 Ctrl+C 退出）。');
          browserChild = null;
          return;
        }
        console.log('[PixelVault] 应用窗口已关闭，正在安全退出本地服务...');
        await cleanup();
        process.exit(0);
      });
      browserChild.on('error', () => {
        browserChild = null;
        openFallbackUrl(instance.url);
      });
    } else {
      console.log('[PixelVault] 未检测到 Edge/Chrome，改用系统默认浏览器打开...');
      openFallbackUrl(instance.url);
    }
  }

  process.on('SIGINT', async () => {
    await cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', async () => {
    await cleanup();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('[PixelVault] 启动失败:', err);
  process.exit(1);
});
