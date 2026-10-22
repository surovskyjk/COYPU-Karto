#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "COYPU Karto needs Node.js 22.18 or newer: https://nodejs.org"; exit 1; }
node -e "const v = process.versions.node.split('.').map(Number); process.exit(v[0] > 22 || (v[0] === 22 && v[1] >= 18) ? 0 : 1)" || { echo "COYPU Karto needs Node.js 22.18 or newer, the installed version is older: https://nodejs.org"; exit 1; }
# Release packages ship their dependencies, a source checkout installs them on the first start
[ -f release.json ] || [ -d node_modules ] || npm ci --no-audit --no-fund || exit 1
exec node src/host/main.ts "$@"
