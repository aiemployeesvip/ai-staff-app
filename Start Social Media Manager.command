#!/usr/bin/env bash
# macOS / Linux: double-click to start Social Media Manager (macOS opens .command files in Terminal).
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20+ is needed first: download it from https://nodejs.org (or: brew install node), then open this again."
  read -r -p "Press Enter to close..."; exit 1
fi
[ -d node_modules ] || { echo "First start: installing the app's parts (a few minutes)..."; npm install || { read -r -p "npm install failed. Press Enter to close..."; exit 1; }; }
echo "Starting Social Media Manager. Leave this window open; closing it stops the app."
npm run app
