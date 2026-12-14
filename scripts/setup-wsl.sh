#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$PWD" == /mnt/* ]]; then
  echo "Bitte eine separate Arbeitskopie im Linux-Homeverzeichnis verwenden." >&2
  exit 1
fi
if [[ $(node -v) != v14.21.3 || $(npm -v) != 6.* ]]; then
  echo "Bitte im Projektordner zuerst nvm use ausführen." >&2
  exit 1
fi
for tool in python3 make g++; do command -v "$tool" >/dev/null; done
export npm_config_nodedir="$(dirname "$(dirname "$(command -v node)")")"
export npm_config_python="$(command -v python3)"
test -f "$npm_config_nodedir/include/node/node.h"
if [[ -e node_modules || -L node_modules ]]; then
  echo "node_modules existiert bereits. Vor der Neuinstallation separat sichern." >&2
  exit 1
fi
npm ci --production --ignore-scripts --prefer-offline --no-audit
npm rebuild talib tulind --build-from-source --no-audit
node -e 'for (const name of ["ccxt","mathjs","numbro","talib","tulind","lolex"]) require(name)'
