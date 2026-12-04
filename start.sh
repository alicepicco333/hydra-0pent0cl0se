#!/bin/sh
# Hydra 0pent0cl0se launcher for macOS and Linux: serves this folder and opens it in Chrome, Edge, Chromium or Firefox.
# On a USB stick (tools/usb.mjs) the browser keeps its settings on the stick. Needs Node 22 or newer.
cd "$(dirname "$0")" || exit 1
MODE=""
[ -d ../node ] && MODE="--portable"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js was not found. Install Node 22 or newer from nodejs.org, then run start.sh again."
  exit 1
fi
exec node server.mjs --open $MODE "$@"
