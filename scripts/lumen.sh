#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
lumen_node="$(command -v node || true)"
if [ -z "$lumen_node" ]; then
  lumen_node="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
fi
if [ ! -x "$lumen_node" ]; then
  printf 'Lumen requiere Node.js 22.13 o posterior. Instálalo desde https://nodejs.org\n'
  exit 1
fi
export PATH="$(dirname "$lumen_node"):$PATH"
case "${1:-preview}" in
  build)
    "$lumen_node" node_modules/typescript/bin/tsc -b
    exec "$lumen_node" node_modules/vite/bin/vite.js build
    ;;
  dev)
    exec "$lumen_node" node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173
    ;;
  test)
    exec "$lumen_node" node_modules/vitest/vitest.mjs run
    ;;
  preview)
    if [ ! -f dist/index.html ]; then sh scripts/lumen.sh build; fi
    exec "$lumen_node" node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173
    ;;
  *) printf 'Usa: sh scripts/lumen.sh [dev|build|test|preview]\n'; exit 1 ;;
esac
