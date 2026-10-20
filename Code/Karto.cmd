@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo COYPU Karto potrebuje Node.js 22 nebo novejsi: https://nodejs.org
  pause
  exit /b 1
)
if not exist "node_modules\" (
  echo Instaluji zavislosti...
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
node src\host\main.ts %*
exit /b %errorlevel%
:failed
echo Instalace zavislosti selhala.
pause
exit /b 1
