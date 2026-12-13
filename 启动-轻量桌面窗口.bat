@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [PixelVault] 未检测到 Node.js，请先安装 Node.js 18+ : https://nodejs.org/
  pause
  exit /b 1
)
echo [PixelVault] 正在启动轻量本地桌面窗口版...
node server\launch-app.mjs
if errorlevel 1 (
  echo [PixelVault] 启动异常，请检查上方错误信息。
  pause
)
