@echo off
setlocal
cd /d "%~dp0"
rem Prefer the Node.js runtime bundled in the Windows release package, otherwise use the installed one
set "KARTO_NODE=node"
if exist "runtime\node\node.exe" (
  set "KARTO_NODE=%~dp0runtime\node\node.exe"
) else (
  where node >nul 2>nul
  if errorlevel 1 goto noNode
)
"%KARTO_NODE%" -e "const v = process.versions.node.split('.').map(Number); process.exit(v[0] > 22 || (v[0] === 22 && v[1] >= 18) ? 0 : 1)"
if errorlevel 1 goto oldNode
if not exist "release.json" if not exist "node_modules\" (
  echo Instaluji zavislosti...
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
"%KARTO_NODE%" src\host\main.ts %*
exit /b %errorlevel%
:noNode
echo COYPU Karto potrebuje Node.js 22.18 nebo novejsi: https://nodejs.org
pause
exit /b 1
:oldNode
echo COYPU Karto potrebuje Node.js 22.18 nebo novejsi, nainstalovana verze je starsi: https://nodejs.org
pause
exit /b 1
:failed
echo Instalace zavislosti selhala.
pause
exit /b 1
