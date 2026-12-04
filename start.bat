@echo off
rem Hydra 0pent0cl0se launcher: double-click to serve this folder and open it in Chrome or Edge (Firefox if neither is there).
rem server.mjs picks the port (5290, or the next free one) and opens the page itself, so the browser gets the right address.
rem On a USB stick (tools/usb.mjs) it uses the Node next to it, and the browser keeps its settings on the stick.
title Hydra 0pent0cl0se
cd /d "%~dp0"
set "NODE="
set "MODE="
if exist "%~dp0..\node\node.exe" set "NODE=%~dp0..\node\node.exe"
if exist "%~dp0..\node\node.exe" set "MODE=--portable"
if exist "%~dp0node\node.exe" set "NODE=%~dp0node\node.exe"
if defined NODE goto run
where node >nul 2>nul
if errorlevel 1 goto nonode
set "NODE=node"
:run
"%NODE%" server.mjs --open %MODE% %*
echo.
echo   Press any key to close this window.
pause >nul
exit /b 0
:nonode
echo.
echo   Node.js was not found. Install Node 22 or newer from nodejs.org, then double-click start.bat again.
echo.
pause
exit /b 1
