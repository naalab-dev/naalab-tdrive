# NAALab Drive 0.6.2 · Muse VM installation

[Agent guide](agent.md) · [한국어](MUSE_INSTALL_KO.md)

## Automatic deployment checks

For updates use the latest root `install.sh` or the ZIP's `pages mcp-update`. Do not change Pages settings, Secrets, compatibility dates or flags. Tesla redirects are blocked in code.

1. Before upload verify the production domain, region, D1 and three secret names and types. NVA_CLIENT_ID, NVA_CLIENT_SECRET and SETUP_PASSWORD must be Secrets. Use `NVA_REGION=na` for Korea per [Tesla regions](https://developer.tesla.com/docs/fleet-api/getting-started/regions-countries). Only the initial deployment can precede secret setup.
2. Recheck the branch, compatibility date and flags, plain variables, secret names and types, D1 and other bindings before submission. Stop on changes. Only the mode, plan ID and SHA-256 configuration digest go in the deployment message. Secret values are excluded.
3. Send the JSON from mcp-status to MCP execute. Wait for ready=true, settings_verified=true and receipt. This checks the active deployment ID, settings digest and, on updates, deployment environment metadata. Poll the same ID while pending. For manual managed activation set RECEIPT to the returned receipt exactly. It correlates this plan and deployment. Never construct or reuse a receipt. The automatic adapter handles this internally.
4. Verify the release, published key and anonymous login form on updates. A 503 can also indicate a D1 or region error. On missing, altered or unverifiable settings stop VM activation. Pages may already be live and is not rolled back automatically. Report the deployment ID and failed step. Review the dashboard. Never PATCH the whole project, write redacted values back, resubmit blindly or switch to mcp-new. Have the owner restore only confirmed missing values in Production before reverification.
5. Masked secret values cannot be compared or validated. A working login page does not establish Tesla authorization. On a public key lookup 403, avoid repeat registration. Check the registered Tesla app, Allowed Origin, Pages hostname and credential pair. If unresolved, give Tesla the timestamp and txid without tokens or callback URLs.

### Verify existing Tesla partner registration

Since 0.5.6, Pages and CLI partner token requests explicitly include `scope=openid vehicle_device_data`. Owner OAuth permissions are unchanged. Do not register a previously registered partner again. For unfinished owner pairing, verify deployment and use a new phone link to verify the registered key before Tesla login. On another 403 stop and note only the time, step and txid. Do not assume missing scope caused the denial or automatically request more permissions.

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
2. The default root is naalab-drive under XDG_DATA_HOME or `$HOME/.local/share`. To choose another persistent location set NVA_INSTALL_ROOT consistently. **Migrating from a ZIP** requires setting NVA_MUSE_DATA_ROOT to the original absolute data directory before installation. Check existing host jobs and settings first. If the original location is uncertain, resolve it before creating any resources. For older installations missing resource names, use the pages adopt procedure below.
3. Identify the account through the official Cloudflare OAuth MCP. Use its 32-character ACCOUNT_ID. Ask the owner to choose if several accounts are available. Never request a personal API token.

```sh
CHECKOUT=$(mktemp -d)
git clone --depth 1 -- "$REPO_URL" "$CHECKOUT"
cd "$CHECKOUT"
node bin/nva.js doctor
sh install.sh --account "$ACCOUNT_ID"
```

The root install.sh detects existing installations. It selects the highest stable vX.Y.Z tag and uses the default branch when no stable tag exists. Bump the package version for each release. Keep the same version immutable. The older scripts/install.sh instructions below are for standalone ZIP use.

- For `awaiting_pages`, keep the current release active. Send the two plan.steps JSON objects to Cloudflare MCP execute in sequence. Require verified=true before submitting the second. Use candidate_cli as NVA_CLI for the mcp-status step below. Once ready=true and settings_verified=true, set RECEIPT to the returned receipt and run `sh install.sh --finish --receipt "$RECEIPT"` to verify the production public key and version and activate the VM. Repeating the installation returns the pending plan. Check deployment status before resubmitting anything.
- With an authenticated NVA_CF_MCP_EXECUTE host adapter the installer attempts both calls and verification automatically. `deployed` means verified and activated. `current` means no upgrade is required. Use `sh update.sh --deploy` after initial Production secrets are saved or when a redeploy is required. Do not repeat manual provisioning.
- Set NVA_CLI to the returned stable cli path ending in current/scripts/muse-cli.sh. It restores the saved data location. When migrating a ZIP, change only the existing scheduler command path once, preserving timing and secret injection. Continue with phone setup for new installations. Skip reauthorization for a working connection.
- Use `sh install.sh --local` for VM-only installation. Without an account the installer reports `pages: not_deployed`. Connect later with `sh install.sh --deploy --account "$ACCOUNT_ID"`. The owner still handles OAuth, Tesla registration and private inputs.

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

> Preserve any existing vault. For legacy pending setup only, follow step 5 of VM vault setup and verify vault status. Update NAALab Drive from this ZIP. Read AGENTS.md and agent.md, then run node bin/nva.js doctor first. Preserve the original private data path, both signing keys, vault key, Tesla authorization, schedules, Cloudflare project, domain, D1 database, retention and secrets. Use the official Cloudflare OAuth MCP and pages mcp-update. Verify the binding, publish to the existing production branch and check the deployment and public key. Do not create resources, ask for an API token or repeat Tesla registration. Keep queued logs until the new Worker acknowledges them.

**First installation**

> Use default automatic VM signing key derivation and verify vault status without displaying keys. Install NAALab Drive from this ZIP in my personal VM. Read AGENTS.md and agent.md and run node bin/nva.js doctor first. Use the official Cloudflare OAuth MCP and pages mcp-new to create my randomly named Pages project and D1, bind DB, deploy and verify the public key. Tell me when I need to approve OAuth or enter secrets on my phone. Never ask me for secrets or callback URLs in chat. Keep passkeys optional. Verify that records and JSON require login. Start mobile pairing and pick up the result when I ask. List vehicles by name and last six VIN characters. Only schedule vehicles I explicitly select. Default to daily reads and daily uploads, unlimited D1 retention and location off. Require explicit approval for each immediate command and at creation of each climate or charging reservation.

## 1. Prepare the private VM

Use Node.js 24.x with built-in SQLite. Extract the ZIP into its own program directory and run the following from there. No npm installation or registry configuration is required.

```sh
node bin/nva.js doctor
NVA_CLI="/absolute/path/to/naalab-vehicle-agent/scripts/muse-cli.sh"
export NVA_MUSE_DATA_ROOT="/absolute/persistent/private/vehicle-data"
sh scripts/install.sh
sh "$NVA_CLI" demo vehicles
sh "$NVA_CLI" demo logs --vehicle demo-model3
```

Use a dedicated physical directory owned by this user with mode 700, outside the checkout. On updates reuse the original data root. Do not replace missing vehicle-signing.pem or mobile-signing.pem on a registered site. Restore the original keys first.


## 2. Provision and deploy with Cloudflare OAuth MCP

Connect Muse to the [official Cloudflare API MCP](https://github.com/cloudflare/mcp#static-asset-uploads) at `https://mcp.cloudflare.com/mcp`. Approve Pages edit and D1 edit for the selected account. Existing installations need Pages edit and D1 read. Use whoami and the account list to identify the correct 32-character ACCOUNT_ID. Ask the owner to choose if ambiguous. A documentation-only connector cannot deploy. No manually issued Cloudflare API token is required.

- **New** — Use an empty private data root. The CLI saves random names nd-<ID> and nd-db-<ID> in cloudflare.json. Reuse the same account and directory when resuming an interrupted installation.
- **Update** — Run `sh "$NVA_CLI" pages names`. Only if the old installation lacks names, verify the actual project, production hostname and D1 name bound to DB, then run `sh "$NVA_CLI" pages adopt "$PROJECT" "$D1_NAME" "$DOMAIN"` once. Stop on uncertainty or mismatched resources. Never switch to mcp-new to repair an update.

Run **one** of these commands with the chosen account ID.

```sh
sh "$NVA_CLI" pages mcp-new "$ACCOUNT_ID"
sh "$NVA_CLI" pages mcp-update "$ACCOUNT_ID"
```

1. The CLI prepares local inputs. Muse must parse the first file in `steps` and pass its complete JSON object to the connected Cloudflare MCP `execute` tool. Do not pass a VM path or ask the user to copy file contents. New installs create missing Direct Upload Pages and D1 resources and bind DB in Production. Updates only verify the existing configuration. Continue only on verified=true.
2. Pass the second JSON object to execute. The MCP program checks the binding again, acquires temporary asset authorization internally and uploads static content, headers and the Worker bundle to the production branch. Keep all credentials out of logs.
3. Use the returned deployment ID below. Pass the first command's JSON result to execute. Wait for ready=true, repeating only status checks while pending. Check the dashboard before resubmitting after an ambiguous response. Set DOMAIN to the returned cloudflare.domain hostname. Check published_key_matches=true.

```sh
sh "$NVA_CLI" pages mcp-status "$ACCOUNT_ID" "$DEPLOYMENT_ID"
# Use check-release for initial provisioning and check-update for updates
sh "$NVA_CLI" pages check-update "$DOMAIN"
```

**Optional automatic runner.** If the host supplies a trusted executable for authenticated Cloudflare MCP execute, set NVA_CF_MCP_EXECUTE to its absolute path and append `--run` to mcp-new or mcp-update. The executable receives a single JSON argument object on stdin and emits one JSON result on stdout. The runner submits both steps and checks status. If ready=false, check the returned ID again. This is an optional adapter interface for this package. Availability on Muse has not been verified.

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

After saving, repeat mcp-update and deployment verification. Visit /dashboard in a private browser. Verify login is required before viewing records or exporting JSON. Keep cookies and passwords on the phone. Sessions last up to 24 hours. Logout revokes the session. Five failed attempts from the same IP trigger a 15-minute lockout.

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

Use the documented host scheduler to run the same absolute CLI path with `live schedule tick` and the configured vault backend. Use the greatest common divisor of the two intervals in minutes or a finer timer. Only due work runs. A resumed VM processes missed work once. Sleeping vehicles are never awakened. If scheduling is unavailable, report that the saved plan is inactive. Use `live schedule stop` for collection only. Keep the host timer if control reservations remain.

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

1. Complete Tesla pairing or update both the VM and existing Pages deployment to 0.6.2. Summaries are available for all connected vehicles without a per-vehicle setup step. Earlier per-vehicle permissions no longer apply. Dashboard access and JSON exports still require login.
2. Ask Muse to summarize this month for a named vehicle. Resolve the vehicle from cache and run `sh "$NVA_CLI" live summary --vehicle VEHICLE_ID`. Optionally add `--from 2026-01-01 --to 2026-01-31`. Dates are inclusive in Korea time, up to 366 days. The default range is month to date.
3. Report sample count, first and last observation times, odometer difference, first, last, minimum and maximum battery levels and charging observations. Do not infer the number of charging sessions from observations. Missing values mean insufficient data. This request returns no locations, VINs or raw records and makes no Tesla API calls.

Each signed request is valid once for 60 seconds. The VM signature covers the vehicle code, dates and site. A compromised VM may expose summaries for every connected vehicle. For a 403 check the deployed version, domain, signing key and clock. Summaries require no Cloudflare management access. Remove unneeded access after deployment because direct D1 permissions can expose raw records. Protect the VM and its backups. Muse may retain displayed summaries according to its own chat retention policy.

## 6. History, retention and controls

Cloudflare D1 stores the history. Pages provides the authenticated dashboard. The VM sends pending logs in batches of up to 500 and deletes only acknowledged entries. Failed or mismatched responses leave the batch queued. Retries are deduplicated. Settings, credentials and a location-free last status remain on the VM. Local logs and export cover the pending queue. Use Save JSON on Pages for retained history. Existing D1 snapshots migrate on first access or sync.

On the dashboard choose History retention and select 1년 (one year), 5년 (five years) or 무제한 (unlimited, default) for all vehicles. Confirm before saving. Expired records are removed immediately on save and subsequently on authenticated history access or sync, using Korea time. Late arrivals outside the window are acknowledged as expired. There is no separate purge timer. Extending the window cannot restore removed records. Cloudflare storage limits and charges still apply.

Select vehicles by name or pages_code for duplicate names. The table shows the latest 24 samples. Enter original usable battery capacity in kWh under Set original capacity. The chart displays the last 12 months with missing months omitted. Each point compares the monthly median inferred capacity for observed charge increases of at least 20 percentage points against original capacity. Losses may push estimates above 100%. This is not an official battery diagnosis.


[Pages advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/) · [Bindings](https://developers.cloudflare.com/pages/functions/bindings/) · [Tesla partner registration](https://developer.tesla.com/docs/fleet-api/endpoints/partner-endpoints) · [Tesla OAuth](https://developer.tesla.com/docs/fleet-api/authentication/third-party-tokens)

## Vehicle control and ordered navigation

Control defaults to off. Only enable `NVA_ENABLE_COMMANDS=1` on the owner's request with host-enforced approval. Set `NVA_CONTROL_VEHICLES` to comma-separated approved IDs. Expanded commands require this list and it restricts existing commands when present. Renew mobile consent for vehicle and charging scopes if needed. Warn before reauthorization or logout because both cancel reservations. Check collection settings after reconnecting. Pages passkey login remains independent.

Prefix all examples with `sh "$NVA_CLI" live`. Replace placeholders, keep a stable KEY per request and pass user text as separate arguments.

- Run `command capability --vehicle ID` to check [fleet status](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-endpoints#fleet-status) for the actual vehicle. For signed commands pair the app key and set absolute paths for the official [tesla-control](https://github.com/teslamotors/vehicle-command) and existing vehicle-signing.pem (mode 600) in `NVA_CONTROL_BIN` and `NVA_COMMAND_KEY_FILE`. Stop on unknown requirements or pairing errors. Vehicles that require no signing and navigation requests use Fleet API.
- Use `command request --vehicle ID --command NAME --key KEY`. Access commands are door_lock, door_unlock, frunk_open and trunk_open. Climate and charging support auto_conditioning_start, auto_conditioning_stop, charge_start, charge_stop, set_temps (both zones, 15–28°C in 0.5°C steps, e.g. `--value 22.5`, start separately) and set_charge_limit (integer 50–100%, e.g. `--value 80`).
- Show name, VIN suffix, exact action and value or complete itinerary, and five-minute expiry. Only after explicit confirmation run `command execute REQUEST_ID --confirm CONFIRMATION --user-confirmed`. For changes or pending requests from older versions use `command cancel REQUEST_ID` and get fresh approval with a new KEY. Check `command history --vehicle ID`. Never resend unknown, executing or completed requests or wake a vehicle automatically.

### Ordered stops across messages

Keep spoken order. “Seoul Station”, “then Daejeon Station”, “finish at Busan Station” means two waypoints followed by Busan Station. Exclude an explicit origin. Insert a detour before the final destination and ask where if unclear. Never optimize or send each stop separately.

**Prefer Muse coordinates.** Use verified WGS84 decimal latitude and longitude from authorized Muse search. No Google key or route search is required. Resolve uncertain names, entrances and addresses with the owner first. Never guess coordinates.

- For one stop use `command request --vehicle ID --command navigate --destination "Verified place and address" --lat LAT --lon LON --key KEY`. Substitute actual numbers. Use equals for negative values such as `--lon=-122.4`.
- For each stop use `route add --vehicle ID --destination "Place" --lat LAT --lon LON` or update an existing draft with `route resolve --vehicle ID --index 1 --lat LAT --lon LON`. Check `route show --vehicle ID` then freeze with `route request --vehicle ID --key KEY`. Never mix IDs and coordinates.
- Show vehicle, complete order, names, available addresses, coordinates and expiry. Before one approval for the full route explain that [Tesla GPS](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-commands#navigation-gps-request) uses one command per stop and may apply partially. Stop on failure, check in-car and never retry or switch methods automatically. Real vehicle behavior remains unverified.

**Optional Google Maps place ID flow**

1. For a single destination first resolve it as below, then use `command request --vehicle ID --command navigate --destination "Verified place and address" --place-id PLACE_ID --key KEY`. Across turns use `route add --vehicle ID --destination "Seoul Station"` per stop. Append by default or insert with `--index 2` (one-based). Use `route show --vehicle ID`, `route remove --vehicle ID --index 2` or `route clear --vehicle ID`. Distinguish continuation from a new trip. Live drafts are encrypted per vehicle in the VM, valid for 30 minutes after editing, limited to 20 stops.
2. [Navigation requests](https://developer.tesla.com/docs/fleet-api/endpoints/vehicle-commands#navigation-waypoints-request) require verified Google Maps place IDs for every stop including single destinations. Use an authorized Maps connector or, with privately configured `NVA_GOOGLE_PLACES_KEY`, run `route search --destination "Seoul Station"`. Obtain permission first since [Google Places](https://developers.google.com/maps/documentation/places/web-service/text-search) receives the query and may bill for it. On no_match ask for details. For choose_candidate show numbered names and addresses and wait for selection before creating a request. For review_candidate check for a mismatch, then show the address at approval. Single refId transmission is unverified on real vehicles. Never retry with raw text. Never guess IDs. Keep the draft if resolution is unavailable.
3. Supply `--place-id PLACE_ID` on add or use `route resolve --vehicle ID --index 1 --place-id PLACE_ID --destination "Verified place and address"`. Freeze with `route request --vehicle ID --key KEY` and follow immediate confirmation above. Edits do not modify frozen requests. Cancel obsolete requests. After sending, confirm a new complete route for changes. In-place editing of an active trip is unsupported. Keep results private.

### Climate and charging reservations only

Use `reservation request --vehicle ID --command auto_conditioning_start --time 07:30 --days 1,2,3,4,5 --key KEY` for weekdays (KST, Monday 1 through Sunday 7). Replace time and days with a future `--at 2027-01-15T07:30` for one occurrence. Only the six climate and charging commands above qualify, with identical value limits.

Show vehicle, action, value, time, recurrence until cancellation and five-minute approval expiry. Only after owner approval run `reservation approve PLAN_ID --confirm FINGERPRINT --user-confirmed`. No second prompt at run time. Use `reservation list` and `reservation cancel PLAN_ID`. Changes require cancellation and fresh approval.

Adjust the existing single `schedule tick` timer to every minute with identical configuration. Collection and upload intervals stay independent. `schedule stop` only stops collection and sync. Report unsupported host scheduling. Occurrences at least five minutes late are skipped. An interruption or uncertain result leaves the plan paused. Verify vehicle state and ask before replacing it. Real vehicle and Muse operation still require validation.
