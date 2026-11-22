#!/usr/bin/env bash
# Start the local MongoDB (installed in ~/.local/opt, data in ~/.local/share/ai-staff/mongo).
# Only reachable from this computer. Run once after each restart of the computer.
set -e
MONGOD="${MONGOD:-$HOME/.local/opt/mongodb-9.0.4/bin/mongod}"
DATA="${AI_STAFF_DATA:-$HOME/.local/share/ai-staff}"
mkdir -p "$DATA/mongo" "$DATA/logs"
if (echo > /dev/tcp/127.0.0.1/27017) 2>/dev/null; then echo "MongoDB is already running."; exit 0; fi
"$MONGOD" --dbpath "$DATA/mongo" --bind_ip 127.0.0.1 --port 27017 --logpath "$DATA/logs/mongod.log" --fork
echo "MongoDB started (data in $DATA/mongo)."
