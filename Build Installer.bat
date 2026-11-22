@echo off
title Build AI Staff Installer
cd /d "%~dp0"
echo ============================================================
echo  Building the AI Staff Windows installer (.exe)
echo ============================================================

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed. Installing it...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  echo Done. Close this window and run "Build Installer" again.
  pause
  exit /b
)

echo.
echo [1/3] Installing the app's parts (first time takes a few minutes)...
call npm install --no-audit --no-fund
if errorlevel 1 ( echo npm install failed. Check your internet connection. & pause & exit /b 1 )

echo.
echo [2/3] Building and scrambling the app...
call npm run build:all
if errorlevel 1 ( echo Build failed - send Aaron the lines above. & pause & exit /b 1 )

echo.
echo [3/3] Making the installer...
call npm run dist:win
if errorlevel 1 ( echo Installer step failed - send Aaron the lines above. & pause & exit /b 1 )

echo.
echo ============================================================
echo  DONE. Your installer is in the "dist-installer" folder:
dir /b dist-installer\*.exe
echo ============================================================
pause
