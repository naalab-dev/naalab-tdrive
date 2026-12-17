#!/bin/sh
set -eu
umask 077
root=$(CDPATH= cd -P -- "$(dirname -- "$0")" && pwd)
command -v node >/dev/null 2>&1 || { echo '{"error":"node_24_required"}' >&2; exit 1; }
node "$root/bin/nva.js" doctor >/dev/null
exec node "$root/scripts/manage.mjs" install "$@"
