@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Installer Node.js LTS fra https://nodejs.org/ og start filen igen.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
call npm.cmd run dev -- --host 127.0.0.1 --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo Start mislykkedes. Tjek fejlbeskeden ovenfor.
pause
exit /b 1
