#!/bin/sh
set -eu
umask 077
root=$(CDPATH= cd -P -- "$(dirname -- "$0")" && pwd)
node "$root/bin/nva.js" doctor >/dev/null
exec node "$root/scripts/manage.mjs" install "$@"
