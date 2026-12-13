@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo [PixelVault] 未检测到 Node.js，请先安装 Node.js 18+ : https://nodejs.org/
  pause
  exit /b 1
)
if not exist "node_modules\electron" (
  echo [PixelVault] 首次启动桌面软件版，正在安装 Electron 依赖...
  call npm install
  if errorlevel 1 (
    echo [PixelVault] 依赖安装失败，请检查网络连接。
    pause
    exit /b 1
  )
)
echo [PixelVault] 正在启动 Electron 独立桌面软件版...
call npm run desktop
if errorlevel 1 (
  echo [PixelVault] 桌面软件版启动异常，请检查上方错误信息。
  pause
)
