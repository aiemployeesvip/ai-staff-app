#!/bin/sh
# Started by the "Social Media Manager" desktop icon. Logs go to ~/.local/share/ai-staff/logs/app.log
LOGS="$HOME/.local/share/ai-staff/logs"
mkdir -p "$LOGS"
cd "$(dirname "$0")/.." || exit 1
echo "=== $(date) ===" >> "$LOGS/app.log"
exec /usr/bin/node scripts/start-app.mjs >> "$LOGS/app.log" 2>&1
