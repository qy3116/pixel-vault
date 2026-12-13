@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [PixelVault] 未检测到 Node.js，请先安装 Node.js 18+ : https://nodejs.org/
  pause
  exit /b 1
)
node scripts\create-desktop-shortcut.mjs
if errorlevel 1 (
  echo [PixelVault] 创建桌面快捷方式失败，请检查上方错误信息。
  pause
  exit /b 1
)
echo.
echo [PixelVault] 完成！现在可以直接在桌面双击「PixelVault 账号手账」图标启动。
pause
