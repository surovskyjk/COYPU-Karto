#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "COYPU Karto needs Node.js 22 or newer: https://nodejs.org"; exit 1; }
[ -d node_modules ] || npm ci --no-audit --no-fund || exit 1
exec node src/host/main.ts "$@"
