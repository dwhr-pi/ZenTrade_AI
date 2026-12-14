#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p data/paper-btc
exec 9>data/paper-btc/lock
flock -n 9 || exit 0
nodebin="$HOME/.nvm/versions/node/v22.23.5/bin/node"
test -x "$nodebin"
while [[ ! -f data/paper-btc/stop ]]; do
  "$nodebin" scripts/paper-web.js &
  pid=$!
  while kill -0 "$pid" 2>/dev/null; do
    if [[ -f data/paper-btc/stop ]]; then
      kill "$pid" || true
      wait "$pid" || true
      exit 0
    fi
    sleep 2
  done
  wait "$pid" || true
  sleep 10
done
