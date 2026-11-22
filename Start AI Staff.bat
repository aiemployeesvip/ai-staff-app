@echo off
title AI Staff
cd /d "%~dp0"

rem 1) Node.js (the engine the app runs on). Installs it once if missing.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed. Installing it now...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  echo.
  echo Done. Close this window and double-click "Start AI Staff" again.
  pause
  exit /b
)

rem 2) Google Chrome is used as the AI's browser.
if not exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" if not exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" if not exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
  echo Google Chrome isn't installed. Installing it now...
  winget install -e --id Google.Chrome --accept-source-agreements --accept-package-agreements
)

rem 3) First run only: download the app's parts (a few minutes).
if not exist node_modules (
  echo First-time setup: installing the app's parts. This takes a few minutes...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Setup failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

rem 4) Start everything: database, AI browser, backend, and the app window.
echo Starting AI Staff...
call npm run app
pause
