#!/bin/sh
# Call from any working directory on the owner's private AI host. The legacy filename is the stable CLI path.
set -eu
umask 077
package_dir=$(CDPATH= cd -P -- "$(dirname -- "$0")/.." && pwd)
if [ -f "$package_dir/.build.json" ]; then
  managed_data=$(node -e '
    const fs=require("node:fs"), path=require("node:path");
    const settings=JSON.parse(fs.readFileSync(path.resolve(process.argv[1],"../../install.json"),"utf8"));
    if (typeof settings.data!=="string" || !path.isAbsolute(settings.data) || !fs.existsSync(settings.data)) process.exit(2);
    process.stdout.write(settings.data);
  ' "$package_dir")
  if [ -n "${NVA_MUSE_DATA_ROOT:-}" ] && [ "$managed_data" != "$NVA_MUSE_DATA_ROOT" ]; then
    echo 'Managed installation data path mismatch.' >&2
    exit 2
  fi
  export NVA_MUSE_DATA_ROOT="$managed_data"
fi
case "${1:-}" in
  doctor) exec node "$package_dir/bin/nva.js" doctor ;;
  demo|live|pages|vault) profile=$1; shift ;;
  *) echo 'Usage: sh scripts/muse-cli.sh doctor | (demo|live|pages|vault) COMMAND [OPTIONS]' >&2; exit 2 ;;
esac
case "${NVA_MUSE_DATA_ROOT:-}" in
  /*) ;;
  *) echo 'Set NVA_MUSE_DATA_ROOT to an absolute, dedicated persistent directory.' >&2; exit 2 ;;
esac
[ "$NVA_MUSE_DATA_ROOT" != / ] && [ ! -L "$NVA_MUSE_DATA_ROOT" ] || exit 2
mkdir -p -- "$NVA_MUSE_DATA_ROOT"
node --input-type=module -e '
  import { lstatSync, realpathSync } from "node:fs";
  import { resolve } from "node:path";
  const path = process.argv[1], stat = lstatSync(path);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || (stat.mode & 0o077) ||
      realpathSync(path) !== resolve(path)) {
    console.error("Use an owner-only directory at its physical path (mode 700).");
    process.exit(2);
  }
' "$NVA_MUSE_DATA_ROOT"
enable_host_proxy() {
  if [ -n "${HTTPS_PROXY:-}${https_proxy:-}${HTTP_PROXY:-}${http_proxy:-}" ]; then
    node -e 'if (!process.allowedNodeEnvironmentFlags.has("--use-env-proxy")) process.exit(1)' ||
      { echo 'Proxy connections require Node.js 24.5 or later in the 24.x line.' >&2; exit 1; }
    export NODE_USE_ENV_PROXY=1
  fi
}
case "$profile" in
  vault) exec node "$package_dir/bin/nva.js" vault "$@" ;;
  pages)
    if [ "${NVA_VAULT_KEY+x}" = x ]; then export NVA_INJECTED_VAULT_PRESENT=1; fi
    unset NVA_VAULT_KEY
    case "${1:-}" in
      check-site|check-release|check-update|mcp-new|mcp-update)
        enable_host_proxy ;;
    esac
    exec node "$package_dir/scripts/pages.mjs" "$@" ;;
  demo) unset NVA_VAULT_KEY; exec node "$package_dir/bin/nva.js" --demo --data-dir "$NVA_MUSE_DATA_ROOT/demo" "$@" ;;
  live)
    case "${1:-}/${2:-}" in
      route/radar|route/radar-all) enable_host_proxy ;;
    esac
    exec node "$package_dir/bin/nva.js" --data-dir "$NVA_MUSE_DATA_ROOT/live" "$@" ;;
esac
