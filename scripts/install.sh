#!/bin/sh
set -eu
# This installer installs no dependencies, downloads no binaries and changes no HOME files.
NVA_PACKAGE_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
case "${1:-}" in
  --muse|"") ;;
  *) echo "Usage: sh scripts/install.sh [--muse]" >&2; exit 2 ;;
esac
command -v node >/dev/null 2>&1 || { echo 'Node.js 24.x is required.' >&2; exit 1; }
node -e 'if(Number(process.versions.node.split(".")[0])!==24)process.exit(1);require("node:sqlite")' || { echo 'Use Node.js 24.x with built-in SQLite.' >&2; exit 1; }
chmod +x "$NVA_PACKAGE_ROOT/bin/nva.js"
node "$NVA_PACKAGE_ROOT/bin/nva.js" doctor
echo "Preparation only. Muse installation requires personal Cloudflare Pages and D1 verification." >&2
if [ "${1:-}" = "--muse" ]; then
  exec sh "$NVA_PACKAGE_ROOT/scripts/muse-cli.sh" pages mobile
fi
echo "Ready: node $NVA_PACKAGE_ROOT/bin/nva.js --demo vehicles"
