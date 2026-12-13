/**
 * Creates a Windows Desktop shortcut (.lnk) for PixelVault with its custom pixel-glass icon.
 * Defaults to the silent lightweight desktop window launcher so your existing data/vault.json opens
 * directly with zero console window flash.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function psQuote(str) {
  return `'${String(str).replace(/'/g, "''")}'`;
}

function runPowerShell(script) {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  const res = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    { encoding: 'utf8' }
  );
  if (res.error) throw res.error;
  if (res.status !== 0) {
    throw new Error((res.stderr || res.stdout || `PowerShell exited with code ${res.status}`).trim());
  }
  return (res.stdout || '').trim();
}

function main() {
  if (process.platform !== 'win32') {
    console.error('[PixelVault] Desktop .lnk shortcut generator is only supported on Windows.');
    process.exit(1);
  }

  const iconPath = path.join(ROOT_DIR, 'electron', 'icon.ico');
  if (!fs.existsSync(iconPath)) {
    const gen = spawnSync(process.execPath, [path.join(ROOT_DIR, 'scripts', 'generate-icon.mjs')], {
      stdio: 'inherit'
    });
    if (gen.status !== 0) {
      throw new Error('Failed to generate electron/icon.ico');
    }
  }

  const modeArgIdx = process.argv.indexOf('--mode');
  const mode = modeArgIdx >= 0 ? process.argv[modeArgIdx + 1] : 'lightweight';
  const portableExe = path.join(ROOT_DIR, 'dist-desktop', 'PixelVault-1.0.0-win-x64-portable.exe');
  const vbsLauncher = path.join(ROOT_DIR, '启动-轻量桌面窗口（静默无黑框）.vbs');
  const wscriptExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'wscript.exe');

  let targetPath;
  let args;
  let workingDir;
  let shortcutName;
  let description;

  if (mode === 'portable') {
    if (!fs.existsSync(portableExe)) {
      throw new Error(`未找到便携版可执行文件：${portableExe}`);
    }
    targetPath = portableExe;
    args = '';
    workingDir = path.dirname(portableExe);
    shortcutName = 'PixelVault 桌面版.lnk';
    description = 'PixelVault · 软萌像素账号手账（独立便携桌面版）';
  } else {
    if (!fs.existsSync(vbsLauncher)) {
      throw new Error(`未找到启动脚本：${vbsLauncher}`);
    }
    targetPath = wscriptExe;
    args = `"${vbsLauncher}"`;
    workingDir = ROOT_DIR;
    shortcutName = 'PixelVault 账号手账.lnk';
    description = 'PixelVault · 软萌像素账号手账（本地轻量桌面版）';
  }

  const psScript = `
$ErrorActionPreference = 'Stop'
$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop ${psQuote(shortcutName)}
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnkPath)
$sc.TargetPath = ${psQuote(targetPath)}
$sc.Arguments = ${psQuote(args)}
$sc.WorkingDirectory = ${psQuote(workingDir)}
$sc.IconLocation = ${psQuote(`${iconPath},0`)}
$sc.Description = ${psQuote(description)}
$sc.WindowStyle = 1
$sc.Save()

Add-Type -Namespace Win32 -Name ShellNotify -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("shell32.dll")]
public static extern void SHChangeNotify(int wEventId, int uFlags, System.IntPtr dwItem1, System.IntPtr dwItem2);
"@
[Win32.ShellNotify]::SHChangeNotify(0x08000000, 0x0000, [System.IntPtr]::Zero, [System.IntPtr]::Zero)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Write-Output $lnkPath
`;

  const createdPath = runPowerShell(psScript);
  console.log(`[PixelVault] 桌面快捷方式已创建: ${createdPath}`);
  console.log(`[PixelVault] 使用图标: ${iconPath}`);
}

try {
  main();
} catch (err) {
  console.error('[PixelVault] 创建桌面快捷方式失败:', err?.message || err);
  process.exit(1);
}
