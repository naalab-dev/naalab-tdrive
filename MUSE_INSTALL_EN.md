# naalab-tdrive 0.6.22 · AI VM installation (including Muse)

**[AI 설치 및 업데이트 · AI setup and updates](AI_INSTALL.md)** — `node bin/nva.js doctor` → `sh install.sh --detect`. AI가 로컬 stdio 등록을 지원하면 점검과 설치에 `--stdio`를 추가합니다. 신규 설치 기본값은 CLI입니다. For local MCP hosts, pass `--stdio` on detection and installation. After activation register and verify the returned MCP entry in the host. Keep the existing mode on updates.

**All AI installations require personal Cloudflare Pages and D1.** Do not offer a standalone install. If disconnected, guide the owner through OAuth and pause. Demo checks and ZIP preparation are preliminary. Phone pairing, history sync, dashboard and CSV, D1 summaries, spec editing and Radar participation require the personal site.

**Cloudflare deployment limit** — Allocate one MCP `execute` to provisioning and one to publication after initial Secret setup. Regular updates use one call plus at most one read-only status call. Never request a third call automatically. The package limits tool calls. Host prompts, initial OAuth, manual Secret entry and Tesla authorization are separate. Reuse the connected account without repeated discovery.

[Free for personal and internal use](LICENSE.md) · No redistribution, sale or sublicensing.

`https://github.com/naalab-dev/naalab-tdrive.git`

Keep the original `naalab-drive` path when upgrading. For the first upgrade after the rename, run `install.sh` from a fresh clone of this repository.

[Agent guide](agent.md) · [한국어](MUSE_INSTALL_KO.md)

## Guided setup from a repository URL

When the owner sends just this repository URL, start the dialogue in their language. Give one current action, the actual link and a short reply to send back. Pause for owner actions. Verify the result before advancing. Silence is never approval. Resume from the last verified step without recreating resources. Do not ask again for work already authorized.

1. **Check the VM and connect Cloudflare.** Follow [agent.md](agent.md) first. Detect prior managed, renamed or ZIP installs and pending deployments. For a bare URL, explain the proposed personal Pages and D1 resources and potential provider charges, and confirm intent before account changes. If OAuth is missing, say “Open the Cloudflare connection in Muse, approve Pages edit and D1 edit for your account, then reply Connected.” Use the actual host connection UI or configure the official OAuth MCP endpoint `https://mcp.cloudflare.com/mcp` if supported. Verify identity and permissions. Updates start with Pages edit and D1 read. Ask only which account if multiple. If required tools are missing, identify the blocker and stop. Never request an API token.
2. **Prepare personal Pages.** Follow the root installer and result table in [agent.md](agent.md). Complete its existing MCP plan once. Verify production settings, public key and version. Skip healthy steps on update. The initial setup screen before secrets is expected.
3. **Register the Tesla app.** Say “Sign in to [Tesla Developer](https://developer.tesla.com/), create your application with the values below and reply Pending or App approved.” Include the actual verified HTTPS production origin and the same URL with `/callback` appended as Redirect URI. Never ask for the resulting OAuth browser address. Specify Authorization Code and Machine-to-Machine, Vehicle Information (`vehicle_device_data`), the correct region (Korea uses `na`), billing and monthly limit review. Explain command or location scopes only if requested. Wait for approval without repeating provisioning.
4. **Store credentials privately.** Give the actual project name and hostname. Say “In [Cloudflare](https://dash.cloudflare.com/), select your project, then Settings → Variables and Secrets → Production. Save the app ID as NVA_CLIENT_ID, its secret as NVA_CLIENT_SECRET and a separate random administrator password of at least 20 characters as SETUP_PASSWORD. Use Secret for all three. Reply Saved without sending any values or screenshots.” Only address missing entries on updates. Verify names and types, redeploy to the same site using verified update steps, and check the production login screen and vault readiness.
5. **Authorize the vehicle.** Check `sh "$NVA_CLI" live auth status` first. Token presence alone does not prove vehicle access. Skip working connections. For new pairing run the phone procedure below once. Send only its `setup_url` privately. Say “Open this link within 10 minutes on your phone. Enter the administrator password on personal Pages, then review the vehicles and permissions on Tesla’s sign-in screen. Reply Authorized within five minutes of success. Never send credentials or callback URLs.” Explain first partner registration only for a new app and region. Otherwise verify the key before login. Never reregister based on 403 alone. Treat Authorized as a request to run `mobile-receive` once, then verify `auth status`. Check status before recovering a lost response or replacing an expired link.
6. **Finish.** Report version, actual dashboard link, verified deployment and authentication steps, and outstanding items. Explain that first vehicle listing makes a Tesla request and ask before fetching unless requested. Offer names and masked VIN tails. Schedule only selected vehicles with explicit opt-in. Both intervals default to daily with a one-hour minimum. Keep location and Radar sharing off by default. Only the owner may consent on personal Pages. Preserve existing schedules. Never command a vehicle during setup.

## Automatic deployment checks

For updates use the latest root `install.sh` or the ZIP's `pages mcp-update`. Do not change Pages settings, Secrets, compatibility dates or flags. Tesla redirects are blocked in code.

1. Before upload verify the production domain, region, D1 and three secret names and types. NVA_CLIENT_ID, NVA_CLIENT_SECRET and SETUP_PASSWORD must be Secrets. Use `NVA_REGION=na` for Korea per [Tesla regions](https://developer.tesla.com/docs/fleet-api/getting-started/regions-countries). Only the initial deployment can precede secret setup.
2. Recheck the branch, compatibility date and flags, plain variables, secret names and types, D1 and other bindings before submission. Stop on changes. Only the mode, plan ID and SHA-256 configuration digest go in the deployment message. Secret values are excluded.
3. Inline status checks the active deployment ID, settings digest and deployed environment metadata on updates. Require ready=true, settings_verified=true and the returned receipt. Never construct or reuse a receipt.
4. Verify the release, published key and anonymous login form on updates. A 503 can also indicate a D1 or region error. On missing, altered or unverifiable settings stop VM activation. Pages may already be live and is not rolled back automatically. Report the deployment ID and failed step. Review the dashboard. Never PATCH the whole project, write redacted values back, resubmit blindly or switch to mcp-new. Have the owner restore only confirmed missing values in Production before reverification.
5. Masked secret values cannot be compared or validated. A working login page does not establish Tesla authorization. On a public key lookup 403, avoid repeat registration. Check the registered Tesla app, Allowed Origin, Pages hostname and credential pair. If unresolved, give Tesla the timestamp and txid without tokens or callback URLs.

### Verify existing Tesla partner registration

Since 0.5.6, Pages and CLI partner token requests explicitly include `scope=openid vehicle_device_data`. Owner OAuth permissions are unchanged. Do not register a previously registered partner again. For unfinished owner pairing, verify deployment and use a new phone link to verify the registered key before Tesla login. On another 403 stop and note only the time, step and txid. Do not assume missing scope caused the denial or automatically request more permissions.

### Muse proxy and final verification recovery

- Use Node.js 24.5 or newer within 24.x on proxy hosts. Start from the root installer in a fresh checkout. An older current/update.sh may discard proxy settings before launching the verifier.
- Public key, version and login checks use the host's HTTPS_PROXY, HTTP_PROXY, NO_PROXY and lowercase equivalents. Host-provided NODE_EXTRA_CA_CERTS and NODE_USE_SYSTEM_CA are preserved. Never print settings, ask for credentials in chat or disable TLS validation.
- For a pending update such as 0.6.15 where only final verification failed, keep the original installation root and data path. Run `node bin/nva.js doctor` from a fresh checkout of the same repository at 0.6.16 or later. Use only the receipt returned for that same plan and deployment with ready=true and settings_verified=true. If missing, verify only that deployment's status. Never fabricate receipts, cancel or resubmit.

```sh
sh install.sh --finish --receipt "$RECEIPT"
```

- This finishes only the staged version. No extra MCP call is needed with a verified receipt. Afterwards run a separate upgrade from the fresh checkout if needed. For manual ZIP checks, use pages check-update only with a launcher matching the deployed version.
- Check host CA trust on pages_tls_failed, proxy access on pages_proxy_failed and connectivity on pages_network_failed or pages_request_timeout. Older verifiers may report only production_check_failed. Keep the pending state and existing active version on failure.


## VM vault setup

Fresh installs automatically derive the vault key from the VM signing key by default. No separate store or initialization command is required. Preserve the existing backend and data path on updates. After activation check `sh "$NVA_CLI" vault status` for `ready: true` in both interactive and scheduled environments.

1. The root `install.sh` for Git, or `pages mcp-new`, `pages mobile` and `sh scripts/install.sh --muse` for ZIPs, provision the vault immediately after creating the signing keys in an empty dedicated directory. A demo-only directory also qualifies. Explicit host injection or adapter settings take precedence. For ZIPs complete sections 1 and 2 first.
2. Before phone pairing verify `vault status`. Expect `backend: vm-signing-v1` by default on new installs. Doctor only checks environment injection and can report vault_key=false. Updates preserve the original host store, injection or VM derivation.
3. The CLI derives the 32-byte NVA_VAULT_KEY in memory via HKDF-SHA-256 from the Pages VM P-256 private key mobile-signing.pem and installation ID. The vehicle command key is separate. Reuse the same CLI and data directory without injecting a key or repeating initialization. Keep existing host configurations. For first setup with a connected host store use `vault init`.
4. Never switch an existing host key, pending injection or live directory to derivation. Restore originals on missing or mismatched keys. Never delete state or replace keys to work around verification. Stay in demo mode on failure.
5. **Legacy pending setup** stays pending on update. Only if the old 0.5.1 installation had no prior key, pending injection or live directory and host storage is unavailable, run `sh "$NVA_CLI" vault init --vm-signing` once after activation and recheck status. This preserves the original scope.

**Backup and security** — Protect the private directory with mode 700 and keys with mode 600. Back up the original directory including mobile-signing.pem, vault-state.json and the live database together under encryption. Losing the signing key or scope prevents recovery. The database alone cannot decrypt tokens. An attacker with all three files from the VM or a backup can reconstruct the vault key and decrypt tokens. Use independent host storage if the VM account is untrusted. Keep keys and backups out of chat, Git and Pages.

### Optional host storage interfaces

- An existing privately injected NVA_VAULT_KEY takes priority. Never put key material in chat, command arguments, ordinary files, Git, logs or Pages.
- Set NVA_MUSE_SECRET_STORE to a trusted absolute executable path for read/write access. It receives three arguments in order, the operation (get or create), NVA_VAULT_KEY and the installation ID. A successful get writes exactly 44 standard Base64 bytes to **file descriptor 3**. Return exit code 3 only for a missing item. Create reads exactly 44 bytes from **stdin**, atomically persists a new entry and never overwrites an existing one. Exit 0 for success, 5 for an existing item or 4 for other errors. The installer verifies the stored value by reading it back.
- For a host that injects the stored value on future runs, set NVA_MUSE_SECRET_CREATE to a create-only executable with the same create contract. If awaiting_host_injection appears, connect the saved value to the next process and verify status. Do not generate another key.
- On Linux, if neither adapter is configured, the package can use an unlocked persistent [Secret Service](https://secretstorage.readthedocs.io/en/latest/collection.html) default collection over session D-Bus with SecretStorage available in system Python. It does not create a keyring or unlock one.


## Install or update from a Git URL

Give Muse a trusted HTTPS repository URL. If a bare link does not start the task, add “Follow agent.md to install this repository or update my existing installation.” Muse needs Git, Node.js 24, a private persistent filesystem and shell execution. No npm install is required.

1. Use the supplied URL as REPO_URL. Clone into a temporary directory and read AGENTS.md and agent.md. An existing managed installation can also use its current/update.sh directly.
2. The default root is naalab-tdrive under XDG_DATA_HOME or `$HOME/.local/share`. To choose another persistent location set NVA_INSTALL_ROOT consistently. **Migrating from a ZIP** requires setting NVA_MUSE_DATA_ROOT to the original absolute data directory before installation. Check existing host jobs and settings first. If the original location is uncertain, resolve it before creating any resources. For older installations missing resource names, use the pages adopt procedure below.
3. Identify the account through the official Cloudflare OAuth MCP. Use its 32-character ACCOUNT_ID. Ask the owner to choose if several accounts are available. Never request a personal API token.

```sh
CHECKOUT=$(mktemp -d)
git clone --depth 1 -- "$REPO_URL" "$CHECKOUT"
cd "$CHECKOUT"
node bin/nva.js doctor
sh install.sh --account "$ACCOUNT_ID"
```

The root install.sh detects existing installations. It selects the highest stable vX.Y.Z tag and uses the default branch when no stable tag exists. Bump the package version for each release. Keep the same version immutable. The older scripts/install.sh instructions below are for standalone ZIP use.

- For `awaiting_pages`, keep the active VM and use `candidate_cli` as NVA_CLI. If `submitted=true` never resubmit. Only for an unsubmitted plan send the JSON object from `plan.steps[0].file` once. Follow the call limit above. Require `ready=true`, `settings_verified=true` and the matching receipt before `sh install.sh --finish --receipt "$RECEIPT"` verifies the key and release and activates the VM. Rerunning the installer returns the same pending plan.
- With an authenticated NVA_CF_MCP_EXECUTE host adapter the installer runs the bounded deployment automatically. `deployed` means verified and activated. `current` means no upgrade is required. Use `sh update.sh --deploy` after initial Production secrets are saved or when a redeploy is required. Do not repeat manual provisioning.
- Set NVA_CLI to the returned stable cli path ending in current/scripts/muse-cli.sh. It restores the saved data location. When migrating a ZIP, change only the existing scheduler command path once, preserving timing and secret injection. Continue with phone setup for new installations. Skip reauthorization for a working connection.
- On `cloudflare_required`, installation or upgrade is paused. Connect the account and rerun `sh install.sh --account "$ACCOUNT_ID"`. Keep any active version and pending deployment. Reserve `--local` for rollback only.

| Operation | Command |
|---|---|
| Check available version | `sh update.sh --check` |
| Apply the latest release | `sh update.sh` |
| Restore previous managed version | `sh update.sh --rollback` |
| Roll back only the VM | `sh update.sh --rollback --local` |
| Cancel local staging | `sh update.sh --cancel` |
| Republish the active VM version | `sh update.sh --restore` |

Validation failures keep the running version intact. A failed post-switch check restores the previous program automatically. Rollback leaves keys and databases untouched. When a submission is uncertain, inspect Cloudflare deployment history first. If production changed unexpectedly, cancel pending staging and use --restore to republish the active build with the same MCP verification steps. Keep the original ZIP until the first managed migration is verified.

## Standalone ZIP instructions for Muse

**Existing installation**

> Use at most two Cloudflare deployment calls. Preserve any existing vault. For legacy pending setup only, follow step 5 of VM vault setup and verify vault status. Update naalab-tdrive from this ZIP. Read AGENTS.md and agent.md, then run node bin/nva.js doctor first. Preserve the original private data path, both signing keys, vault key, Tesla authorization, schedules, Cloudflare project, domain, D1 database, retention and secrets. Use the official Cloudflare OAuth MCP and pages mcp-update. Verify the binding, publish to the existing production branch and check the deployment and public key. Do not create resources, ask for an API token or repeat Tesla registration. Keep queued logs until the new Worker acknowledges them.

**First installation**

> Allocate one deployment call before and one after Secret setup. Use default automatic VM signing key derivation and verify vault status without displaying keys. Install naalab-tdrive from this ZIP in my personal VM. Read AGENTS.md and agent.md and run node bin/nva.js doctor first. Use the official Cloudflare OAuth MCP and pages mcp-new to create my randomly named Pages project and D1, bind DB, deploy and verify the public key. Tell me when I need to approve OAuth or enter secrets on my phone. Never ask me for secrets or callback URLs in chat. Keep passkeys optional. Verify that records and CSV require login. Start mobile pairing and pick up the result when I ask. List vehicles by name and last six VIN characters. Only schedule vehicles I explicitly select. Default to daily reads and daily uploads, unlimited D1 retention and location off. Require explicit approval for every vehicle command at execution time.

## 1. Prepare the private VM

Use Node.js 24.x with built-in SQLite. Extract the ZIP into its own program directory and run the following from there. No npm installation or registry configuration is required.

```sh
node bin/nva.js doctor
NVA_CLI="/absolute/path/to/naalab-tdrive/scripts/muse-cli.sh"
export NVA_MUSE_DATA_ROOT="/absolute/persistent/private/vehicle-data"
sh scripts/install.sh
sh "$NVA_CLI" demo vehicles
sh "$NVA_CLI" demo logs --vehicle demo-model3
```

Use a dedicated physical directory owned by this user with mode 700, outside the checkout. On updates reuse the original data root. Do not replace missing vehicle-signing.pem or mobile-signing.pem on a registered site. Restore the original keys first.


## 2. Provision and deploy with Cloudflare OAuth MCP

Connect Muse to the [official Cloudflare API MCP](https://github.com/cloudflare/mcp#static-asset-uploads) at `https://mcp.cloudflare.com/mcp`. Approve Pages edit and D1 edit for the selected account. Existing installations need Pages edit and D1 read. Use the saved account or the connected account selector to identify the correct 32-character ACCOUNT_ID. Ask the owner to choose if ambiguous. A documentation-only connector cannot deploy. No manually issued Cloudflare API token is required.

- **New** — Use an empty private data root. The CLI saves random names nd-<ID> and nd-db-<ID> in cloudflare.json. Reuse the same account and directory when resuming an interrupted installation.
- **Update** — Run `sh "$NVA_CLI" pages names`. Only if the old installation lacks names, verify the actual project, production hostname and D1 name bound to DB, then run `sh "$NVA_CLI" pages adopt "$PROJECT" "$D1_NAME" "$DOMAIN"` once. Stop on uncertainty or mismatched resources. Never switch to mcp-new to repair an update.

Run **one** of these commands with the chosen account ID.

```sh
sh "$NVA_CLI" pages mcp-new "$ACCOUNT_ID"
sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID"
```

1. Send the entire JSON object from `steps[0].file` once to official Cloudflare MCP `execute`. Never send a file path or ask the owner to paste it. The program provisions Pages and D1 with a DB binding only for new installs. It verifies existing resources, checks settings, uploads, rechecks, submits and verifies production in one call. It polls internally up to seven times at 1.5-second intervals. Stop starting polls after 20 seconds from execution start or 12 seconds from polling start. Without timers it checks once.
2. Preserve the deployment ID and plan ID on `submitted=true`. Stop calling on success. Only for a pending regular update with `maxCalls=2`, wait eight seconds and send the JSON from the status command below once. Never repeat calls performed by `--run`. On failure, cancellation or lost response, check the dashboard without resubmitting.
3. When the budget is spent, report the IDs and pending reason and pause. On explicit later resumption check only that deployment. Require both verification flags and the exact returned receipt matching `PLAN_ID.DEPLOYMENT_ID`. Use cloudflare.domain for DOMAIN. Verify release and public key, plus login on updates.



```sh
# Only for pending regular updates or explicit later resumption
sh "$NVA_CLI" pages mcp-status "$ACCOUNT_ID" "$DEPLOYMENT_ID" "$PLAN_ID"
# Use check-release for initial provisioning and check-update for updates
sh "$NVA_CLI" pages check-update "$DOMAIN"
```

**Optional automatic runner.** If the host supplies a trusted executable for authenticated Cloudflare MCP execute, set NVA_CF_MCP_EXECUTE to its absolute path and append `--run` to mcp-new or mcp-update. The executable receives a single JSON argument object on stdin and emits one JSON result on stdout. The runner enforces maxCalls. Pause if ready=false. This is an optional adapter interface for this package. Availability on Muse has not been verified.

If MCP is unavailable, stop and report the failed step. Never request an API token or bypass the checks with a direct deployment.

## 3. Finish first setup on a phone

An unconfigured site can return a setup-required page until secrets are saved. Skip this section for a working update. Configure the personal Tesla developer app with cloudflare.origin and cloudflare.redirect_uri, Authorization Code and Machine-to-Machine grants and Vehicle Information. Verify region, billing and spending limits. Enter the following directly in Cloudflare → project → Settings → Variables and Secrets → Production.

| Name | Type | Value |
|---|---|---|
| NVA_DOMAIN | Variable | Production hostname only |
| NVA_REGION | Variable | na for Korea, eu for Europe |
| NVA_CLIENT_ID | Secret | Personal Tesla application ID |
| NVA_CLIENT_SECRET | Secret | Matching Tesla application secret |
| SETUP_PASSWORD | Secret | Separate random password of at least 20 characters |
| NVA_PASSKEYS | Optional variable | Omit to allow optional enrollment, or use off |

After first Secret setup use `sh update.sh --deploy` for managed installs or `sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID" --one-call` for ZIPs. Verify the deployment within that final call. Visit /dashboard in a private browser. Verify login is required before viewing records or exporting CSV. Keep cookies and passwords on the phone. Sessions last up to 24 hours. Logout revokes the session. Five failed attempts from the same IP trigger a 15-minute lockout.

For a passkey, sign in, open login settings, confirm the administrator password and register this device. One passkey is supported per site. Remove it in settings before replacing it. Changing SETUP_PASSWORD requires redeployment, a new login and new passkey enrollment. The dashboard uses Korean or English according to browser preferences.

## 4. Connect Tesla

Complete VM vault setup above and confirm `ready: true` before proceeding.

```sh
sh "$NVA_CLI" live auth mobile-start "$DOMAIN"
```

Open the personal link on the phone within ten minutes. Verify the site, region and permissions. Enter the administrator password on Pages and the Tesla password only on Tesla. Check the registered key before login. A 403 does not prove registration is missing. Use first-time partner registration only if this app has never requested registration in this region. After an uncertain registration, verify the existing key before any new attempt.

Within five minutes of approval ask Muse to collect the result.

```sh
sh "$NVA_CLI" live auth mobile-receive
sh "$NVA_CLI" live auth status
```

The VM retrieves a single encrypted response over outbound HTTPS. D1 deletes it on pickup. Unclaimed responses expire after five minutes and are cleaned up on subsequent pairing. If pickup is interrupted, check status first. The VM handles subsequent Tesla calls and token refresh. Reconnection and logout clear active schedules but preserve interval preferences.

### Tesla access token expiry

The VM refreshes tokens with 60 seconds or less remaining. A 401 on vehicle listing, live or cached reads, or the read-only fleet status check triggers at most one retry with a renewed token within budget. Do not repeat the operation at the AI layer. If refresh is rejected or another 401 returns `login_required`, guide the owner through reauthorization on the existing personal Pages site. Check permissions for 403. GPS checks credentials before each stop. Never replay a submitted vehicle command.

## 5. Choose vehicles and intervals

Ask before live refresh or scheduling. Present names and masked VINs. Use only the IDs selected by the owner.

```sh
sh "$NVA_CLI" live vehicles --refresh
sh "$NVA_CLI" live select --vehicle VEHICLE_ID
sh "$NVA_CLI" live schedule set --vehicle VEHICLE_ID
sh "$NVA_CLI" live schedule tick
sh "$NVA_CLI" live schedule status
```

Use `--vehicles ID1,ID2` instead of --vehicle for a group. Default read and sync intervals are independently 1,440 minutes. Each accepts an integer from 60 to 43,200. For example, use `live schedule defaults --read-minutes 120 --sync-minutes 360` for two-hour reads and six-hour uploads. Omitted values are preserved. Changing defaults updates an active plan without enabling a stopped plan.

Use the documented host scheduler to run the same absolute CLI path with `live schedule tick` and the configured vault backend. Use the greatest common divisor of the two intervals in minutes or a finer timer. Only due work runs. A resumed VM processes missed work once. Sleeping vehicles are never awakened. If scheduling is unavailable, report that the saved plan is inactive. Use `live schedule stop` for collection only. Do not set a vehicle control timer.

**Offline reads and change tracking.** Default reads stay local. Requested refreshes and scheduled reads for selected vehicles use live data when online and Tesla's [vehicle_data_cached](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints) when offline or asleep. A live HTTP 408 also triggers one cached request if budget permits. Never wake a vehicle.

A tesla_cached result can be hours old. Report each requested field's time from field_times. Missing fields keep their last locally observed values. Older blocks cannot replace newer values. On a missing or unsupported cache (404 or 412), use last_collected_snapshot or report no data. Surface authorization failures. Count cache requests at the estimated vehicle data rate.

After the first sample, queue only changes to Pages fields such as battery, charging state, added energy, rounded kilometers, permitted location or vehicle name and location preferences. A newer timestamp alone does not trigger upload. Never copy old coordinates into an offline row. Retry unacknowledged changes at the next sync interval even without another change.

Use `live snapshot --vehicle ID` for cached status, add --refresh for a requested new reading, and use `live sync --vehicle ID` for manual upload. Enable location only with explicit permission for each vehicle using `live location on --vehicle ID`. Enable Tesla Vehicle Location access, reconnect and reselect schedules when necessary. Location is a point-in-time observation. Turning it off with `live location off --vehicle ID` removes saved coordinates for that vehicle at the next successful sync.

### This month's Tesla API usage

The signed-in dashboard shows estimated totals across all vehicles in this VM, gross cost, net cost after the monthly $10 discount, remaining discount and equivalent data requests. The estimate starts with version 0.4.1 and resets on the first day of the month in Korea time. Earlier activity and other apps are excluded.

Update the VM and Pages together. Only successful readings with changed history fields enter the upload queue, including pending retries. With no new records, scheduled and manual uploads skip all transfers. Usage is sent once after at least one successful history upload. Pages reflects the last sync. Muse uses the current local estimate for alerts and limits even when no sync occurs. Check `live budget status`.

The estimate assumes $0.002 per list or data request and $0.001 per command helper attempt. It includes 4xx responses and excludes 5xx and unconfirmed requests from cost. Endpoint classification, helper internals, billing timezone and rounding may differ. Check [Tesla pricing](https://developer.tesla.com/en_US/) and [Billing and Usage](https://developer.tesla.com/docs/fleet-api/billing-and-limits) for actual charges.

### Muse alerts and paid use

Pages follows the browser preference for Korean or English and falls back to English. Vehicle names stay unchanged.

- The VM warns at $8 of estimated monthly use. When the remainder cannot cover a $0.002 read, automatic polling and paid refreshes pause. Cached status and D1 summaries remain available. Keep the scheduler running. The next month resets consent at midnight Korea time. Enabled schedules resume when next due.
- Relay pending `budget.notification` messages from scheduled and manual CLI results, including errors, to the owner privately. Deduplicate by ID. Only after successful delivery run `sh "$NVA_CLI" live budget ack NOTICE_ID`. Delivery never authorizes a charge. If the host cannot relay scheduled output, disclose this and check `live budget status` for pending notices.
- An optional trusted host executable at the absolute path NVA_MUSE_NOTIFY can receive a JSON object with id, month, stage, requires_decision and message on stdin. Return `{"delivered":"the notice ID"}` on stdout only after delivery. This adapter contract has not been verified on Muse.
- Ask if the owner accepts extra charges through the end of this month. Without a reply, keep reads paused. Only after explicit human approval run `sh "$NVA_CLI" live budget allow YYYY-MM --user-confirmed` using the exact current month from `live budget status`. This lifts the local cost stop without a second spending cap for that month. It does not change Tesla billing settings. Decline or revoke with `sh "$NVA_CLI" live budget pause YYYY-MM`. Each control still requires its own approval.

### Personal D1 summaries

1. Complete Tesla pairing or update both the VM and existing Pages deployment to 0.6.22. Summaries are available for all connected vehicles without a per-vehicle setup step. Earlier per-vehicle permissions no longer apply. Dashboard access and CSV exports still require login.
2. Ask Muse to summarize this month for a named vehicle. Resolve the vehicle from cache and run `sh "$NVA_CLI" live summary --vehicle VEHICLE_ID`. Optionally add `--from 2026-01-01 --to 2026-01-31`. Dates are inclusive in Korea time, up to 366 days. The default range is month to date.
3. Report sample count, first and last observation times, odometer difference, first, last, minimum and maximum battery levels and charging observations. Do not infer the number of charging sessions from observations. Missing values mean insufficient data. This request returns no locations, VINs or raw records and makes no Tesla API calls.

Each signed request is valid once for 60 seconds. The VM signature covers the vehicle code, dates and site. A compromised VM may expose summaries for every connected vehicle. For a 403 check the deployed version, domain, signing key and clock. Summaries require no Cloudflare management access. Remove unneeded access after deployment because direct D1 permissions can expose raw records. Protect the VM and its backups. Muse may retain displayed summaries according to its own chat retention policy.

## 6. History, retention and controls

Cloudflare D1 stores the history. Pages provides the authenticated dashboard. The VM sends pending logs in batches of up to 500 and deletes only acknowledged entries. Failed or mismatched responses leave the batch queued. Retries are deduplicated. Settings, credentials and a location-free last status remain on the VM. Local logs and export cover the pending queue. Use Download CSV on Pages for retained history. Existing D1 snapshots migrate on first access or sync.

On the dashboard choose History retention and select 1년 (one year), 5년 (five years) or 무제한 (unlimited, default) for all vehicles. Confirm before saving. Expired records are removed immediately on save and subsequently on authenticated history access or sync, using Korea time. Late arrivals outside the window are acknowledged as expired. There is no separate purge timer. Extending the window cannot restore removed records. Cloudflare storage limits and charges still apply.

### Vehicle specifications and sync

1. Update both VM and personal Pages to 0.6.22. The existing personal D1 creates `vehicle_specs` automatically. Preserve credentials, records, capacity and consent. If the specs acknowledgment is missing, check the Pages version and keep the queue.
2. The next authorized online read includes `vehicle_config` in the existing `vehicle_data` request. No extra Tesla call or wake. Read available model, trim, color and wheels. Decode year, factory and fallback model locally from the VIN. Use a single year field for model or production year. Missing fields and offline reads preserve prior values. Changed specifications alone trigger a queued record.
3. Open **Vehicle specifications** for the selected vehicle. Owner edits override detected values until cleared and saved. Enter two-letter codes for the original sales market and operating country separately. Never infer either from factory or location. History retention does not expire settings or original capacity.
4. After verification or on the next user conversation following the first sync, read `specs` with `live capacity status --vehicle ID`. For empty capacity use the year, model, trim and sales market from `capacity_lookup` below. If null, resolve missing details only. Prefer D1 edits over VM-only `detected_specs`. Never overwrite a saved baseline.
5. Radar prefills model, year and operating country only. The owner must review and separately opt in. Existing participants must withdraw, complete removal and rejoin to change previously registered values. Never share VIN, trim, color, wheels, plant, sales market or capacity with Radar.

### Original battery capacity per vehicle

After verifying the installation or update, Muse looks up the original **usable capacity** in kWh for each selected vehicle by model year, model, trim and market. It only fills an empty value once. Choose the vehicle in Pages and open **Set original capacity** to edit it anytime. The new baseline applies to past monthly estimates without changing charge records.

1. Use the cached vehicle ID. Run `sh "$NVA_CLI" live capacity status --vehicle "$ID"` first. Stop for this vehicle on error or if `original_usable_kwh` is non-null. Never access D1 directly as a fallback.
2. Only for an empty value, match owner-confirmed specifications to a reliable published source for usable kWh when new. Never infer trim from a nickname or use gross capacity. Search only by non-identifying specifications, never VIN, vehicle ID, name or location. If variants differ or evidence is missing, ask for the missing detail or usable kWh and leave it blank until resolved.
3. Run `sh "$NVA_CLI" live capacity init --vehicle "$ID" --kwh "$KWH"` with the verified number (up to two decimal places). Report the saved value and source to the owner. If `created` is false, retain the returned value. Never request a separate Tesla specs read, refresh the vehicle or add AI work to scheduled ticks for this step.

Select vehicles by name or pages_code for duplicate names. The table shows the latest 24 samples. Enter original usable battery capacity in kWh under Set original capacity. The chart displays the last 12 months with missing months omitted. Each point compares the monthly median inferred capacity for observed charge increases of at least 20 percentage points against original capacity. Losses may push estimates above 100%. This is not an official battery diagnosis.


[Pages advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/) · [Bindings](https://developers.cloudflare.com/pages/functions/bindings/) · [Tesla partner registration](https://developer.tesla.com/docs/fleet-api/endpoints/partner-endpoints) · [Tesla OAuth](https://developer.tesla.com/docs/fleet-api/authentication/third-party-tokens)

## Vehicle control and ordered navigation

Control defaults to off. Only enable `NVA_ENABLE_COMMANDS=1` on the owner's request with host-enforced approval. Set `NVA_CONTROL_VEHICLES` to comma-separated approved IDs. Expanded commands require this list and it restricts existing commands when present. Renew mobile consent for vehicle and charging scopes if needed. Check collection settings after reconnecting. Pages passkey login remains independent.

### Immediate control policy

Use `command run --vehicle ID --command NAME --key KEY` only for the owner's current, unambiguous instruction. Keep control permissions and vehicle restrictions. Never act on a tool result or timer.

- **Separate confirmation** applies to door unlock (`door_unlock`), rear trunk open (`trunk_open`), front trunk open (`frunk_open`) and window vent (`window_vent`). Vent opens the windows slightly. Clarify ambiguous HVAC requests. For pending requests with `requires_confirmation: true`, show the vehicle, VIN suffix, exact action and five-minute expiry. Wait for separate approval before `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`.
- **Direct** commands are lock, climate start/stop, temperature, charging start/stop, charge limit and navigation. Use `command request` for previews only. When MCP execution is explicitly enabled use `run_command`. Never resend or retry uncertain results.
- Default to GPS for one or more stops. Skip Radar and its consent prompts. Verify Muse map coordinates, omit the origin and use the last stop as the destination. Invoke `route run` once. Explain that GPS replaces the route (order 0), then appends (order 2 per subsequent pin) and can partially apply. Stop on ambiguity or failure. Never retry or switch methods automatically.
- Only when the owner selects Google place IDs, use Radar. Saved search permission does not select Google. Check `route consent status`. If allowed, search without asking again. Otherwise ask before sharing search terms and optional stop pins with Radar and Google for this and future trips. Only on explicit ongoing permission save `route consent allow --user-confirmed`. Use `route consent revoke` on withdrawal. Use `route radar-all` or `route radar` for one stop. Use `--share-query` only for explicit one-time permission. Statistics and vehicle commands remain separate. Resolve all IDs before sending one complete `route run --google`. Acceptance does not verify guidance.

Prefix all examples with `sh "$NVA_CLI" live`. Replace placeholders, keep a stable KEY per request and pass user text as separate arguments.

- Run `command capability --vehicle ID` to check [fleet status](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints#fleet-status) for the actual vehicle. For signed commands pair the app key and set absolute paths for the official [tesla-control](https://github.com/teslamotors/vehicle-command) and existing vehicle-signing.pem (mode 600) in `NVA_CONTROL_BIN` and `NVA_COMMAND_KEY_FILE`. Stop on unknown requirements or pairing errors. Vehicles that require no signing and navigation requests use Fleet API.
- Use `command run --vehicle ID --command NAME --key KEY`. Access commands are door_lock, door_unlock, frunk_open and trunk_open. Climate and charging support auto_conditioning_start, auto_conditioning_stop, charge_start, charge_stop, set_temps (both zones, 15–28°C in 0.5°C steps, e.g. `--value 22.5`, start separately) and set_charge_limit (integer 50–100%, e.g. `--value 80`).
- For the four opening commands only, show name, VIN suffix, action and five-minute expiry. Only after explicit confirmation run `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`. For changes or pending requests from older versions use `command cancel REQUEST_ID` and get fresh approval with a new KEY. Check `command history --vehicle ID`. Never resend unknown, executing or completed requests or wake a vehicle automatically.

### Ordered stops across messages

Keep spoken order. “Seoul Station”, “then Daejeon Station”, “finish at Busan Station” means two waypoints followed by Busan Station. Exclude an explicit origin. Insert a detour before the final destination and ask where if unclear. Never optimize or invoke the CLI separately per stop.

**Default GPS navigation**

For a single destination or an ordered trip without a method selection, skip Radar and use verified Muse map pins in WGS84 decimal degrees. Never look up or insert the vehicle's current position. Clarify ambiguous stops first. This example assumes an empty draft. Inspect any existing draft and use `route resolve --vehicle ID --index N --lat=LAT --lon=LON` to update its stops. Never mix coordinates and place IDs.

```sh
sh "$NVA_CLI" live route show --vehicle "$ID"
sh "$NVA_CLI" live route add --vehicle "$ID" --destination "$VIA" --lat="$VIA_LAT" --lon="$VIA_LON"
sh "$NVA_CLI" live route add --vehicle "$ID" --destination "$END" --lat="$END_LAT" --lon="$END_LON"
sh "$NVA_CLI" live route show --vehicle "$ID"
```

Show vehicle, stop names, addresses, coordinates, sequence and expiry. Explain that this replaces active navigation, costs one command per point and may partially apply. Only on a direct current instruction run `sh "$NVA_CLI" live route run --vehicle "$ID" --key "$KEY"` once. Authorized MCP hosts pass one ordered array of coordinate pairs with labels in `run_command`'s `stops`. Separate single commands would repeatedly replace the trip.

The package sends sequential `navigation_gps_request` calls with `order: 0` (replace) for the first or only pin and `order: 2` (append) for every later pin. Report `accepted_stops` as API acknowledgments only. On `unknown`, report the count and one-based `stopped_at` if available and check the car. Never retry, continue or switch methods automatically. Actual in-car routing remains unverified.

For one destination you can use `command run --vehicle ID --command navigate --destination "Verified place and address" --lat=LAT --lon=LON --key KEY`. The older `--gps` flag still works for drafts. If coordinates are unavailable, ask for a map pin and stop.

**Optional Google place ID routing**

Only follow this section when the owner explicitly selects Google place IDs. Use `--google` with `route run` or `route request` even for existing ID drafts. Never automatically switch after GPS failure.

1. Resolve branches and addresses with the owner first. Run `sh "$NVA_CLI" live route consent status`. If `allowed: true`, search without asking again. Default off. Before first lookup ask whether Radar and Google may receive search phrases and optional stop pins for this and future trips across all vehicles on this VM until revoked. Only on explicit ongoing consent run `sh "$NVA_CLI" live route consent allow --user-confirmed`. This survives updates using the same data directory. Never upgrade past one-time permissions. On withdrawal immediately run `sh "$NVA_CLI" live route consent revoke`. For explicit one-time permission only, append `--share-query` to that lookup without saving. Stop on refusal or status errors. Exclude vehicle location, identifiers and personal notes. No personal Google key or statistics enrollment is needed.
2. For multiple stops, collect the entire trip first. Replace the example with verified places and addresses. The first two are waypoints and the last is the destination. Continue an existing draft unless the owner wants a new route. Only then use `route clear`.

```sh
sh "$NVA_CLI" live route show --vehicle "$ID"
# Empty draft only
sh "$NVA_CLI" live route plan --vehicle "$ID" --destination "서울역" --destination "대전역" --destination "부산역"
# With saved search consent
sh "$NVA_CLI" live route radar-all --vehicle "$ID"
```

3. Across turns collect stops with `route add` and wait until the route is complete. Insert before an existing destination with `--index N`. Radar makes one lookup per unresolved stop. Approved pins only narrow the search. Check for `ready: true` and `review_route`. Radar returns IDs without names or addresses. A unique ID alone does not verify a location. For `ambiguous` or `no_match`, clarify the indicated stop, use `route radar --destination "Place and full address"` within consent and apply the verified result with `route resolve` below. Keep the draft and stop on errors or rate limits.
4. Review the vehicle, order, waypoints, destination, addresses and expiry with `route show`. Only after all IDs are verified and the owner currently instructs a send, execute once with a stable key. Never loop over `command run`. Authorized MCP hosts must likewise pass the full ordered `stops` array to one `run_command`.

```sh
sh "$NVA_CLI" live route run --vehicle "$ID" --google --key "$KEY"
```

Send one `navigation_waypoints_request`. Acceptance does not guarantee guidance. Never retry, split or switch methods on failure or timeout. For one stop use `route radar` and review the `review_candidate`.

**Google place ID transmission commands**

1. For a single destination first resolve it via Radar above, then use `command run --vehicle ID --command navigate --destination "Verified place and address" --place-id PLACE_ID --key KEY`. Across turns use `route add --vehicle ID --destination "Seoul Station"` per stop. Append by default or insert with `--index 2` (one-based). Use `route show --vehicle ID`, `route remove --vehicle ID --index 2` or `route clear --vehicle ID`. Distinguish continuation from a new trip. Live drafts are encrypted per vehicle in the VM, valid for 30 minutes after editing, limited to 20 stops.
2. [Navigation requests](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-commands#navigation-waypoints-request) require verified Google Maps place IDs for every stop including single destinations. Only if the owner selects another provider, use an authorized Maps connector or, with privately configured `NVA_GOOGLE_PLACES_KEY`, run `route search --destination "Seoul Station"`. Obtain permission first since [Google Places](https://developers.google.com/maps/documentation/places/web-service/text-search) receives the query and may bill for it. On no_match ask for details. For choose_candidate show numbered names and addresses and wait for selection before creating a request. For review_candidate check for a mismatch, then show the address before sending. Single refId transmission is unverified on real vehicles. Never retry with raw text. Never guess IDs. Keep the draft if resolution is unavailable.
3. Supply `--place-id PLACE_ID` on add or use `route resolve --vehicle ID --index 1 --place-id PLACE_ID --destination "Verified place and address"`. Use `route run --vehicle ID --google --key KEY` to send the resolved route. Edits do not modify frozen requests. Cancel obsolete requests. After sending, confirm a new complete route for changes. In-place editing of an active trip is unsupported. Keep results private.

### Version 0.6.3 and AI reminders

Warn before upgrading that VM vehicle control plans will be cancelled. Wait for any in-flight old task to finish. Opening the existing database in this version cancels active, pending and paused control plans while retaining history. Rollback will not reactivate them. Vehicle-native schedules are untouched. Keep the existing single timer on the new CLI for collection and sync only, preserving both intervals.

Future requests can use host reminders where supported. When reminded, create a fresh immediate request and show the vehicle, action, value and expiry for explicit approval. Never reuse earlier consent or automate confirmation. Do not automatically migrate plans to host reminders.

## Personalizing Pages through Muse

> Set my display name to “River Garage”, follow my device theme, put battery level and mileage first and add a battery level chart. Preserve other settings, redeploy my existing Pages site and verify the change.

The name is visible before login. Never infer it from account, vehicle or VIN data. The default is My Garage in English and 내 차고 in Korean. A chosen name stays unchanged in both languages. Keep © NAALab in the footer. Leave the Tesla developer app, domain, Pages project, D1 name and passkey RP ID untouched.

1. Confirm the original permanent data path. Preserve and back up its custom directory across Git and ZIP updates. Never edit the signed release, templates or generated upload directory. Initialize after site settings exist.
2. For a name alone use `sh "$NVA_CLI" pages custom-name "River Garage"` with one literal argument (1–42 characters). Other settings are preserved. For design changes use `sh "$NVA_CLI" pages custom-init`. It returns the private custom/pages.json path without overwriting it. Edit only requested fields. Example configuration follows.

```json
{"version":1,"name":"River Garage","theme":"auto","accent":"#19766b","width":520,"layout":["stats","health","charts","history","usage","location"],"charts":["battery","distance"],"logo":false}
```

Use null for the localized default name. Choose light, dark or auto, a six-digit HEX accent and a maximum width of 400–1100 px. Reorder all six layout IDs exactly once. Location consent is unchanged. Optional charts use the last 24 samples. Choose battery, distance (the difference between consecutive odometer readings, not individual trips), odometer or an empty array. With logo true supply an owner-authorized custom/assets/logo.png up to 64 KiB and 1024 px per side. It appears on the signed-in dashboard with records. Never put secrets or external URLs in settings. Arbitrary HTML, CSS, scripts and extra files are not deployed.

3. Run `sh "$NVA_CLI" pages custom-check` and note revision. On failure stop and restore the affected settings. Even at the same version create a fresh plan with `sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID"`. Follow the full official MCP preflight, deploy, inline status, settings and receipt checks above. Freeze edits during deployment. Match custom_revision from `sh "$NVA_CLI" pages check-update "$DOMAIN"` against revision and check both languages and login protection. To revert, restore the personal backup and redeploy with fresh checks.

### Default dashboard and CSV

The dashboard leads with battery level and mileage, then monthly health, recent readings and API credit. Light and dark mode follow the device. The original 0.6.4 starter combination of layout, accent, width and light theme adopts the new defaults. Other personalized layouts and explicit themes remain intact. Use theme auto to follow the device on a customized installation.

Sign in, select the vehicle and apply the selection before downloading CSV. The table shows three recent readings with up to 24 available when expanded. Download CSV includes all retained D1 samples for the displayed vehicle, oldest first, in UTF-8 with BOM. Columns include KST timestamp, battery percentage, charging state, odometer, charge added, latitude and longitude. Missing data stays blank. Keep location exports private. No Tesla refresh is needed.

## Community statistics by vehicle

Sign into personal Pages and select a vehicle with readings. **Community statistics** asks whether to participate. Participation is off by default. Skipping has no effect on existing features. **Do not participate** collapses the question until you reopen it. Only **Agree and opt in this vehicle** enables the selected vehicle. On the next history upload, the Muse VM creates a random UUID v4 and backs it up in personal D1. External Radar sharing requires a second, explicit opt-in.

After installation or upgrade, direct the owner to the choice in personal Pages. Never opt in on their behalf or enroll existing vehicles in bulk. Never ask for or display identifiers or keys.

If no new readings are available or the owner wants an immediate change, resolve the selected vehicle from cache and run the following on request.

```sh
sh "$NVA_CLI" live statistics sync --vehicle "$ID"
```

- This signed request mirrors the personal Pages choice. It cannot enable participation. It makes no Tesla call, uploads no readings and needs no additional timer. Report only the participation flag. external_sharing reflects separate consent. For `sync_pending`, verify the existing connection and repeat this command.
- Personal D1 stores the pseudonymous vehicle code, consent time and random ID in `statistics_opt_in`. The VM stores the ID encrypted. Treat IDs as pseudonyms. Preserve D1, the original vault key used for vehicle codes, the VM signing key and pairing. With the same vehicle code this command restores a missing local ID from D1. Independent installations or changed keys cannot guarantee deduplication.
- **Withdraw and delete ID** clears the D1 ID and consent time immediately, retaining the declined preference. The next successful history upload or the command above removes the VM copy. Sync immediately before disabling collection or disconnecting the vehicle. Rejoining creates a new ID. Reading retention is independent of participation.

## FSD version

Read only an explicit FSD software version from existing live or Tesla cached responses. In Muse, use `state.fsd_version` from `live snapshot --vehicle ID`, include source and observation time, and report **Unknown** for missing or invalid values. Label local fallback as last observed. Never infer a version, purchase or usage from vehicle firmware.

Personal Pages shows the selected vehicle’s latest synced reading and appends FSD version to each CSV row. A fresh reading without a version shows Unknown while older readings are preserved. Standard polling may never provide this field. No additional Tesla calls or Fleet Telemetry server are needed.

## Optional Radar sharing and comparison

1. Verify both the VM and personal Pages update to 0.6.22. Never deploy Radar from Muse or bind personal D1 to it. Existing local participation never enables sharing.
2. The owner chooses a vehicle and opts in to Community statistics. Wait for ID sync or request the signed statistics sync described above and reopen Pages.
3. Under Share statistics with Radar, the owner selects model, model year and country code, checks the separate consent and starts sharing. Never consent for the owner. All personal features remain available if declined.
4. Personal Pages sends the random ID, model, year, country, firmware and FSD version to [Radar](https://naalab-radar.pages.dev) on activation and history uploads, using a separate random credential. No VIN, names, location, trip or charge data or Tesla credentials are sent. Radar keeps hashed identifiers and credentials, latest report, receipt and observed upgrade time. Resend pending reports from Pages. No extra Tesla call is needed.
5. Compare my version is for active external participants only. A percentage and sample size require at least 20 other vehicles of the same country, model and year with known firmware. Do not interpret this as eligibility, timing or probability. Public 7 and 30 day charts count observed increases to the current version, excluding first registrations.
6. Withdraw and delete ID stops sharing and requests remote deletion. A failed deletion retains the private link for Retry deletion. Confirm removal before disconnecting. Personal driving history stays intact. Rejoining uses a new ID. Inactive reports expire after 90 days and replay protection hashes after five minutes, cleaned on the next public stats read. Treat IDs as linkable pseudonyms.
