#!/usr/bin/env bash
# Double-click this file (or run it) to launch TeakScripts, then open the browser.
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --no-audit --no-fund
PORT="${PORT:-4173}"
( sleep 1; open "http://localhost:$PORT" ) &
PORT="$PORT" node server.js
