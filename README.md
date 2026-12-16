# NAALab Drive

[한국어 README](README_KO.md) · [Muse agent instructions](agent.md) · [English setup](MUSE_INSTALL_EN.md) · [한국어 설치 안내](MUSE_INSTALL_KO.md)

NAALab Drive runs in one owner's private AI VM. It connects a personal Tesla Fleet API app to a Cloudflare Pages dashboard and D1 history. The CLI and local stdio MCP run on Node.js 24 with built-in SQLite. The dashboard follows the browser's Korean or English preference.

## Install with Muse

Share the trusted HTTPS URL of this repository with Muse. For an explicit request, use “Follow agent.md to install or update NAALab Drive, keep my existing settings, and deploy to my own Cloudflare Pages project.”

Start with [agent.md](agent.md). Git, a persistent private directory and shell access are required. Real Tesla access requires a working vault and Tesla OAuth. A repository link alone cannot grant permissions. The owner approves Cloudflare OAuth, configures a personal Tesla developer app and completes Tesla sign-in.

```sh
node bin/nva.js doctor
sh install.sh --account "$ACCOUNT_ID"
```

For a previous ZIP installation, first set NVA_MUSE_DATA_ROOT to the original private data directory. The installer reads the cloned repository origin automatically. It selects the highest stable vX.Y.Z tag or falls back to the default branch before the first release. See [the installation guide](MUSE_INSTALL_EN.md) for MCP handoff, deployment checks and migration.

| Task | From the checkout or managed current directory |
|---|---|
| Install or upgrade VM only | `sh install.sh --local` |
| Check installed and available versions | `sh update.sh --check` |
| Upgrade using saved settings | `sh update.sh` |
| Activate after mcp-status returns settings_verified=true and receipt (set RECEIPT) | `sh install.sh --finish --receipt "$RECEIPT"` |
| Republish after changing secrets | `sh update.sh --deploy` |
| Return to the previous managed build | `sh update.sh --rollback` |

Programs are staged separately from private state. Verification occurs before switching the stable current link. A failed activation restores the old link. Database contents, cloud settings and credentials are never rolled back. If a remote submission is ambiguous, inspect Cloudflare before retrying. Use --cancel to clear pending local staging and --restore to republish the active version.

## Vault key

Fresh installs automatically derive the vault key from the VM signing key by default. No separate store or initialization command is required. Preserve the existing backend and data path on updates. After activation check `sh "$NVA_CLI" vault status` for `ready: true` in both interactive and scheduled environments. See [VM key derivation and backups](MUSE_INSTALL_EN.md).

## Data and controls

- Only explicitly selected vehicles are scheduled. Reads and uploads each default to daily with a one-hour minimum. No automatic waking. An external host scheduler is required.
- Only successfully collected readings enter the upload queue. The VM clears acknowledged logs and retains a location-free last status. D1 retention is one year, five years or unlimited. Location is opt-in per vehicle.
- Signed summaries report distance and battery observations without returning GPS or raw history. Protect the VM and its backups. The dashboard supports passwords, optional passkeys and rate limits.
- Usage estimates are specific to this VM. Alerts depend on the host messaging integration. Paid use requires explicit monthly approval. See [Tesla billing](https://developer.tesla.com/docs/fleet-api/billing-and-limits).
- Control is disabled by default. Use the [Muse guide](MUSE_INSTALL_EN.md) for per-vehicle authorization, signed versus legacy commands, ordered navigation drafts and host approval. Use verified Muse coordinates without a Google key, or Google Maps place IDs for the whole route. GPS sends one command per stop. Resolve ambiguous matches before requesting approval. Only climate and charging support one-time or recurring reservations with approval at creation. Never retry an uncertain command.

## Demo and development

```sh
node bin/nva.js --demo vehicles
node bin/nva.js --demo snapshot --vehicle demo-model3
node --test test/*.test.js
```

The optional local stdio server uses [examples/mcp.json](examples/mcp.json). Never expose the local server publicly. The WebAuthn and BLAKE3 bundles include [WebAuthn licenses](templates/mobile/THIRD_PARTY_LICENSES.txt) and the [hash library license](scripts/blake3.LICENSE).

## Publish a release

Commit the source tree including .github/workflows/release.yml and scripts/release-files.json. Keep secrets and generated data outside the tree. Update package.json, package-lock.json and versioned documentation together. Update the file manifest whenever a release file is added or removed. Push a matching tag after the branch is published.

```sh
git tag -a v0.6.2 -m "NAALab Drive 0.6.2"
git push origin v0.6.2
```

[GitHub Actions](.github/workflows/release.yml) tests the checkout and extracted archive, then publishes a GitHub Release with a ZIP and SHA-256 checksum. The repository must allow Actions and release writes. Build a local archive from a clean committed checkout with `node scripts/release.mjs`. Verify it in dist with `sha256sum -c *.sha256` or `shasum -a 256 -c *.sha256`.

Local tests use simulated services. Actual Muse support, live Tesla access and Cloudflare deployment require verification on the target platform.

**Offline reads and change tracking.** Default reads stay local. Requested refreshes and scheduled reads for selected vehicles use live data when online and Tesla's [vehicle_data_cached](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints) when offline or asleep. A live HTTP 408 also triggers one cached request if budget permits. Never wake a vehicle. Report field timestamps and data source. Sync only changes and unacknowledged records.
