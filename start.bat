@echo off
rem Hydra 0pent0cl0se launcher: double-click to serve this folder and open it in Chrome, on the strong graphics card (Firefox if Chrome is missing).
rem server.mjs picks the port (5190, or the next free one) and opens the page itself,
rem so the browser always gets the right address.
title Hydra 0pent0cl0se
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js was not found. Install Node 22 or newer from nodejs.org, then double-click start.bat again.
  echo.
  pause
  exit /b 1
)
node server.mjs --open --fast
echo.
echo   Press any key to close this window.
pause >nul
