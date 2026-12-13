/**
 * PixelVault Local HTTP Server (Lightweight Desktop Window Edition)
 * Zero third-party dependencies — strictly bound to 127.0.0.1 with per-session token protection,
 * exact host/port pinning, strict 100%-offline CSP, and safe path resolution.
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VaultManager, VaultUserError } from '../shared/vault-core.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB
const OFFLINE_CSP =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";

function isAllowedHost(hostHeader, port) {
  if (!hostHeader || typeof hostHeader !== 'string') return false;
  const normalized = hostHeader.trim().toLowerCase();
  return normalized === `127.0.0.1:${port}` || normalized === `localhost:${port}`;
}

function isAllowedOrigin(originHeader, port) {
  if (!originHeader) return true;
  const normalized = originHeader.trim().toLowerCase();
  return normalized === `http://127.0.0.1:${port}` || normalized === `http://localhost:${port}`;
}

function safeTokenMatch(provided, expected) {
  if (typeof provided !== 'string' || !provided) return false;
  const bufA = Buffer.from(provided, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });

    req.on('end', () => {
      if (tooLarge) {
        reject(new VaultUserError('请求体过大（上限 5 MB）', 'PAYLOAD_TOO_LARGE', 413));
        return;
      }
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new VaultUserError('请求体必须是 JSON 对象', 'INVALID_BODY', 400));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new VaultUserError('无效的 JSON 请求体', 'INVALID_JSON', 400));
      }
    });

    req.on('error', reject);
  });
}

function openDirectoryInOS(dirPath) {
  if (process.platform === 'win32') {
    spawn('explorer.exe', [dirPath], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('open', [dirPath], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [dirPath], { detached: true, stdio: 'ignore' }).unref();
  }
}

export async function createVaultServer(options = {}) {
  const dataDir = options.dataDir || process.env.PIXEL_VAULT_DATA_DIR || path.join(ROOT_DIR, 'data');
  const preferredPort = options.port !== undefined ? Number(options.port) : Number(process.env.PIXEL_VAULT_PORT || 17890);
  const publicDir = path.resolve(options.publicDir || PUBLIC_DIR);
  const sessionToken = crypto.randomBytes(24).toString('hex');

  const vault = new VaultManager(dataDir);
  await vault.init();

  let boundPort = preferredPort;
  let lastOpenDirAt = 0;
  let failedUnlocks = 0;
  let unlockCooldownUntil = 0;

  function sendJson(res, statusCode, payload, extraHeaders = {}) {
    const body = JSON.stringify(payload);
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      ...extraHeaders
    });
    res.end(body);
  }

  function applyCommonHeaders(res, contentType) {
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', OFFLINE_CSP);
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (!isAllowedHost(req.headers.host, boundPort)) {
        sendJson(res, 403, { ok: false, error: 'Forbidden host' });
        return;
      }
      if (!isAllowedOrigin(req.headers.origin, boundPort)) {
        sendJson(res, 403, { ok: false, error: 'Forbidden origin' });
        return;
      }

      const url = new URL(req.url || '/', `http://127.0.0.1:${boundPort}`);
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        sendJson(res, 400, { ok: false, error: '无效的请求路径编码' });
        return;
      }

      // Lightweight loopback health probe (for single-instance launcher coordination)
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, app: 'pixel-vault', pid: process.pid });
        return;
      }

      // === API ROUTES ===
      if (pathname.startsWith('/api/')) {
        const providedToken = String(req.headers['x-pv-token'] || '');
        if (!safeTokenMatch(providedToken, sessionToken)) {
          sendJson(res, 401, { ok: false, error: '无效的本地会话令牌' });
          return;
        }

        if (pathname === '/api/status' && req.method === 'GET') {
          const status = await vault.getStatus();
          sendJson(res, 200, { ok: true, mode: 'local-server', status });
          return;
        }

        if (pathname === '/api/vault' && req.method === 'GET') {
          const data = await vault.getVault();
          sendJson(res, 200, { ok: true, data });
          return;
        }

        if (pathname === '/api/vault' && req.method === 'PUT') {
          const body = await readJsonBody(req);
          const payload = body.data && typeof body.data === 'object' ? body.data : body;
          const data = await vault.saveVault(payload);
          const status = await vault.getStatus();
          sendJson(res, 200, { ok: true, data, status });
          return;
        }

        if (pathname === '/api/unlock' && req.method === 'POST') {
          const now = Date.now();
          if (now < unlockCooldownUntil) {
            const waitSec = Math.ceil((unlockCooldownUntil - now) / 1000);
            sendJson(res, 429, { ok: false, error: `尝试次数过多，请 ${waitSec} 秒后重试` });
            return;
          }
          const body = await readJsonBody(req);
          try {
            const data = await vault.unlock(body.passcode);
            failedUnlocks = 0;
            unlockCooldownUntil = 0;
            const status = await vault.getStatus();
            sendJson(res, 200, { ok: true, data, status });
          } catch (unlockErr) {
            failedUnlocks += 1;
            if (failedUnlocks >= 5) {
              unlockCooldownUntil = Date.now() + 5000;
            }
            throw unlockErr;
          }
          return;
        }

        if (pathname === '/api/lock' && req.method === 'POST') {
          const status = await vault.lock();
          sendJson(res, 200, { ok: true, status });
          return;
        }

        if (pathname === '/api/passcode/set' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const status = await vault.setPasscode(body.newPasscode, body.currentPasscode ?? null);
          sendJson(res, 200, { ok: true, status });
          return;
        }

        if (pathname === '/api/passcode/disable' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const status = await vault.disablePasscode(body.currentPasscode);
          sendJson(res, 200, { ok: true, status });
          return;
        }

        if (pathname === '/api/export' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const bundle = await vault.exportBundle({
            encrypted: Boolean(body.encrypted),
            passcode: typeof body.passcode === 'string' ? body.passcode : ''
          });
          sendJson(res, 200, { ok: true, ...bundle });
          return;
        }

        if (pathname === '/api/import' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const data = await vault.importBundle(body.content, {
            mode: body.mode === 'merge' ? 'merge' : 'replace',
            passcode: typeof body.passcode === 'string' ? body.passcode : ''
          });
          const status = await vault.getStatus();
          sendJson(res, 200, { ok: true, data, status });
          return;
        }

        if (pathname === '/api/sample/load' && req.method === 'POST') {
          const data = await vault.loadSampleData();
          const status = await vault.getStatus();
          sendJson(res, 200, { ok: true, data, status });
          return;
        }

        if (pathname === '/api/vault/clear' && req.method === 'POST') {
          const data = await vault.clearAllAccounts();
          const status = await vault.getStatus();
          sendJson(res, 200, { ok: true, data, status });
          return;
        }

        if (pathname === '/api/backups' && req.method === 'GET') {
          const backups = await vault.listBackups();
          sendJson(res, 200, { ok: true, backups, dataDir: vault.dataDir });
          return;
        }

        if (pathname === '/api/open-data-dir' && req.method === 'POST') {
          const now = Date.now();
          if (now - lastOpenDirAt >= 2000) {
            lastOpenDirAt = now;
            openDirectoryInOS(vault.dataDir);
          }
          sendJson(res, 200, { ok: true, dataDir: vault.dataDir });
          return;
        }

        sendJson(res, 404, { ok: false, error: 'API 端点不存在' });
        return;
      }

      // === STATIC FILES ===
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
        return;
      }

      const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const resolvedPath = path.resolve(publicDir, relPath);
      const relCheck = path.relative(publicDir, resolvedPath);
      if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
        sendJson(res, 403, { ok: false, error: 'Forbidden path' });
        return;
      }

      let fileBuf;
      try {
        const realBase = await fs.realpath(publicDir);
        const realTarget = await fs.realpath(resolvedPath);
        const realRel = path.relative(realBase, realTarget);
        if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
          sendJson(res, 403, { ok: false, error: 'Forbidden path' });
          return;
        }
        fileBuf = await fs.readFile(realTarget);
      } catch (err) {
        if (err && (err.code === 'ENOENT' || err.code === 'EISDIR')) {
          sendJson(res, 404, { ok: false, error: 'Not Found' });
          return;
        }
        throw err;
      }

      const ext = path.extname(resolvedPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      applyCommonHeaders(res, contentType);
      res.setHeader('Cache-Control', 'no-store');

      if (ext === '.html') {
        const html = fileBuf.toString('utf8').replace('__PV_SESSION_TOKEN__', sessionToken);
        res.writeHead(200);
        res.end(req.method === 'HEAD' ? undefined : html);
        return;
      }

      res.writeHead(200);
      res.end(req.method === 'HEAD' ? undefined : fileBuf);
    } catch (err) {
      if (err && (err instanceof VaultUserError || err.isUserError)) {
        const code = err.code === 'VAULT_LOCKED' ? 423 : (err.statusCode || 400);
        const extra = code === 413 ? { Connection: 'close' } : {};
        sendJson(res, code, { ok: false, error: err.message, code: err.code || null }, extra);
      } else {
        console.error('[PixelVault] Unexpected error:', err);
        sendJson(res, 500, { ok: false, error: '本地服务处理失败，请重试' });
      }
    }
  });

  await new Promise((resolve, reject) => {
    const tryListen = (portToTry, allowFallback) => {
      server.once('error', (err) => {
        if (err && err.code === 'EADDRINUSE' && allowFallback) {
          tryListen(0, false);
          return;
        }
        reject(err);
      });
      server.listen(portToTry, '127.0.0.1', () => {
        const addr = server.address();
        boundPort = typeof addr === 'object' && addr ? addr.port : portToTry;
        resolve();
      });
    };
    tryListen(preferredPort, preferredPort !== 0);
  });

  return {
    server,
    vault,
    port: boundPort,
    url: `http://127.0.0.1:${boundPort}`,
    sessionToken,
    close: () =>
      new Promise((resolve) => {
        if (typeof server.closeAllConnections === 'function') {
          server.closeAllConnections();
        }
        server.close(() => resolve());
      })
  };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirect) {
  createVaultServer()
    .then(({ url, vault }) => {
      console.log(`[PixelVault] 本地服务已启动: ${url}`);
      console.log(`[PixelVault] 本地数据目录:   ${vault.dataDir}`);
    })
    .catch((err) => {
      console.error('[PixelVault] 启动失败:', err);
      process.exit(1);
    });
}
