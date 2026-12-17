#!/usr/bin/env node
import {draft,places,radarPlaces,radarConsent,resolveRoute} from '../lib/navigation.js';
import { liveVaultKey, vaultStatus } from '../lib/vault.js';
import { changeBudget, notifyBudget } from '../lib/budget.js';
import { budgetStatus } from '../lib/usage.js';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { startMobile, receiveMobile, uploadHistory, uploadUsage, historySummary, originalCapacity, syncStatistics } from '../lib/mobile.js';
import { configure, defaults, setDefaults, tick } from '../lib/schedule.js';
import { Store } from '../lib/store.js';
import { Auth } from '../lib/auth.js';
import { Fleet, DemoFleet } from '../lib/fleet.js';
import { Agent } from '../lib/agent.js';
import { createDispatcher, runStdio } from '../lib/mcp.js';
import { catalog } from '../lib/tools.js';
import { check, failure, AgentError, limitValue } from '../lib/common.js';
const help = `naalab-tdrive 0.6.21 — Node.js 24, no npm dependencies, one user per VM

node bin/nva.js [--demo] [--data-dir PATH] COMMAND

doctor                         Check VM capabilities and secret configuration
vault status | init [--vm-signing]  Check readiness or initialize via the Muse launcher
status                         Local installation status (no network)
tools                          JSON tool schemas for AI integration
vehicles [--refresh]           Authorized vehicles; first call fetches the list
location on|off --vehicle ID  Opt in per vehicle to GPS snapshots and Pages sync
select --vehicle ID            Set the default vehicle for reads and sync
snapshot [--vehicle ID] [--refresh]  Local state; --refresh reads live or Tesla cached data
statistics sync --vehicle ID   Reconcile community preference with personal D1 only
capacity status --vehicle ID   Read usable kWh and effective specifications from personal Pages
capacity init --vehicle ID --kwh NUMBER  Fill only if missing, no Tesla request
summary --vehicle ID [--from YYYY-MM-DD --to YYYY-MM-DD]  D1 aggregates (KST)
logs --vehicle ID [--limit N]  Saved snapshots (default 50, max 1000)
export --vehicle ID --out FILE [--limit N]  Create JSONL file without overwriting
prune --days N                 Delete snapshots older than N days (min 1)
schedule defaults [--read-minutes N] [--sync-minutes N]  Default 1440 each, minimum 60
schedule set --vehicle ID | --vehicles ID1,ID2   Choose scheduled vehicles
schedule status | tick | stop  VM scheduler invokes tick when due
budget status | ack NOTICE_ID  Check or acknowledge a delivered monthly notice
budget allow YYYY-MM --user-confirmed  Only after explicit consent for this month
budget pause YYYY-MM           Keep or restore the monthly limit
sync --vehicle ID              Upload queued records and monthly usage to personal Pages
auth mobile-start DOMAIN       Create a signed phone setup link
auth mobile-receive            Claim one encrypted result from Pages
auth start                     Generate Tesla authorization URL
auth complete                  Read full callback URL from secret stdin
auth status                    Token presence/expiration only
auth logout                    Delete local tokens and cancel pending requests
route plan --vehicle ID --destination VIA --destination END  Start an ordered 2-20 stop draft
route consent status|revoke     Check or revoke saved Radar search permission
route consent allow --user-confirmed  Save only after explicit ongoing permission
route radar-all --vehicle ID [--share-query]  Resolve draft IDs without sending to Tesla
route add --vehicle ID --destination TEXT [--place-id ID | --lat LAT --lon LON] [--index N]
route show|clear|remove|resolve --vehicle ID [--index N] [--place-id ID | --lat LAT --lon LON]
route radar --destination TEXT [--lat LAT --lon LON] [--share-query]  Look up one Google ID via Radar
route search --destination TEXT  Optional host-configured Google Places
route run --vehicle ID --key KEY [--gps | --google]  GPS by default, --google for verified place IDs
route request --vehicle ID --key KEY [--gps | --google]    Freeze draft for owner confirmation
command capability --vehicle ID  Check Tesla signing requirement and pairing
command history --vehicle ID   Local command requests and results
command run --vehicle ID --command NAME [--value NUMBER] --key KEY
                               Unlock, trunk, frunk and window vent wait for approval
command request --vehicle ID --command NAME [--value NUMBER] --key IDEMPOTENCY_KEY
command get ID                 Read exact request, confirmation and result
command cancel ID              Cancel a pending request
command execute ID --confirm FINGERPRINT --user-confirmed
                               Use ONLY after explicit human confirmation
mcp                            Local stdio MCP server, not an HTTP server
keygen                         Generate vault key for a user-controlled secret store

Allowed commands: navigate --destination TEXT (--lat LAT --lon LON by default | --place-id ID for Google), door_lock, auto_conditioning_start, auto_conditioning_stop,
charge_start, charge_stop, door_unlock, trunk_open, frunk_open, window_vent,
set_temps --value 22.5, set_charge_limit --value 80. Immediate commands only. No driving.
Demo is isolated from live credentials and makes no external requests.
`;
async function readSecretInput() {
  let text = ''; for await (const chunk of process.stdin) { text += chunk; check(Buffer.byteLength(text) <= 16384, 'input_too_large'); }
  check(text.trim(), 'secret_stdin_required', 'Supply the callback URL from a private file or host secret input, not an AI chat message.');
  return text.trim();
}
async function main() {
  check(Number(process.versions.node.split('.')[0]) === 24, 'node_version_required', 'Use Node.js 24.x (built-in SQLite required).');
  const { values: opts, positionals: args, tokens } = parseArgs({ tokens:true, allowPositionals: true, options: {
    google:{type:'boolean'},gps:{type:'boolean'},'share-query':{type:'boolean'},kwh:{type:'string'},lat:{type:'string'},lon:{type:'string'},destination:{type:'string',multiple:true},index:{type:'string'},'place-id':{type:'string'},'vm-signing':{type:'boolean'}, from:{type:'string'}, to:{type:'string'}, vehicles: {type:'string'}, 'read-minutes': {type:'string'}, 'sync-minutes': {type:'string'},
    demo: { type: 'boolean', default: false }, 'data-dir': { type: 'string' }, refresh: { type: 'boolean', default: false }, vehicle: { type: 'string' }, limit: { type: 'string' }, command: { type: 'string' }, value:{type:'string'}, key: { type: 'string' }, confirm: { type: 'string' }, 'user-confirmed': { type: 'boolean', default: false }, out: { type: 'string' }, days: { type: 'string' }, help: { type: 'boolean', short: 'h' }
  } });
  for(const name of ['lat','lon','place-id'])check(tokens.filter(t=>t.kind==='option' && t.name===name).length<=1,'use_route_plan_for_multiple_stops');
  const action = args[0];
  const routeSend=action==='route' && args.length===2 && ['run','request'].includes(args[1]);
  check(!opts.gps || routeSend,'unexpected_gps_option');
  check(!opts.google || routeSend,'unexpected_google_option');
  check(!(opts.gps && opts.google),'conflicting_navigation_methods');
  const radar=action==='route' && args[1]==='radar';
  const plan=action==='route' && args[1]==='plan';
  const radarAll=action==='route' && args[1]==='radar-all';
  if(!plan && opts.destination){
    check(opts.destination.length===1,'use_route_plan_for_multiple_stops');
    opts.destination=opts.destination[0];
  }
  if(plan || radarAll)check(args.length===2 && opts.index===undefined && (!radarAll || !opts.destination),'unexpected_route_arguments');
  check(!opts['share-query'] || radar || radarAll,'unexpected_share_query');
  check(opts.kwh===undefined || (action==='capacity' && args[1]==='init' && /^\d+(?:\.\d{1,2})?$/.test(opts.kwh)),'invalid_usable_kwh');
  check(!opts['vm-signing'] || (action==='vault' && args[1]==='init'),'invalid_vault_option');
  check(opts.value===undefined || (action==='command' && ['request','run'].includes(args[1]) && /^[0-9]+(?:\.[0-9]+)?$/.test(opts.value)), 'invalid_command_value');
  if(opts.lat!==undefined || opts.lon!==undefined){
    check([opts.lat,opts.lon].every(v=>typeof v==='string' && /^-?\d+(?:\.\d+)?$/.test(v)) && opts['place-id']===undefined,'invalid_coordinates');
    opts.lat=Number(opts.lat);
    opts.lon=Number(opts.lon);
  }
  check((opts['place-id']===undefined && opts.lat===undefined) || (radar && opts['place-id']===undefined) || (action==='route' && ['add','resolve'].includes(args[1])) ||
    (action==='command' && ['request','run'].includes(args[1]) && opts.command==='navigate' && opts.destination!==undefined),'unexpected_place_id');
  check(opts.destination===undefined || (action==='route' && ['plan','add','resolve','radar','search'].includes(args[1])) || (action==='command' && ['request','run'].includes(args[1]) && opts.command==='navigate'),'unexpected_destination');
  if (!action || action === 'help' || opts.help) { process.stdout.write(help); return; }
  const print = data => process.stdout.write(JSON.stringify(data, null, 2) + '\n');
  if (action === 'keygen') { check(!process.env.NVA_MUSE_DATA_ROOT && process.stdout.isTTY,'use_host_vault'); process.stdout.write(randomBytes(32).toString('base64') + '\n'); return; }
  if (action === 'tools') { print({ tools: catalog(process.env) }); return; }
  if (action === 'doctor') {
    print({ node: process.versions.node, sqlite_available: true, mode: opts.demo ? 'demo' : 'live', dependency_count: 0, separate_service_login: false, local_mcp: true, http_server: false, configured: { vault_key: !!process.env.NVA_VAULT_KEY, client_id: !!process.env.NVA_CLIENT_ID, client_secret: !!process.env.NVA_CLIENT_SECRET, redirect_uri: !!process.env.NVA_REDIRECT_URI, command_helper: !!process.env.NVA_CONTROL_BIN, paired_key_file: !!process.env.NVA_COMMAND_KEY_FILE }, notes: ['Persistent storage and HTTPS outbound access must be available in the VM.', 'Muse/Pickle automatic installation and MCP support have not been verified.', 'The AI host controls secret visibility and human confirmation.'] }); return;
  }
  const managedRoot=process.env.NVA_MUSE_DATA_ROOT;
  if (action==='vault') {
    check(managedRoot && args.length===2 && ['init','status'].includes(args[1]),'use_vault_launcher');
    const init=args[1]==='init';
    const status=vaultStatus(managedRoot,init,init,opts['vm-signing']);
    print(status);
    if (!status.ready && (!init || opts['vm-signing'])) process.exitCode=1;
    return;
  }
  const directory = opts['data-dir'] || (opts.demo ? process.env.NVA_DEMO_DATA_DIR || './.nva-demo' : process.env.NVA_DATA_DIR || './.nva');
  const key=opts.demo?undefined:managedRoot && resolve(directory)===resolve(managedRoot,'live')
    ? liveVaultKey(managedRoot) : process.env.NVA_VAULT_KEY;
  if (!opts.demo) check(key, 'vault_key_required', 'Inject the original key through the host secret store.');
  delete process.env.NVA_VAULT_KEY;
  const store = new Store({directory,key,demo:opts.demo});
  try {
    const auth = opts.demo ? null : new Auth(store), fleet = opts.demo ? new DemoFleet() : new Fleet({ auth });
    const agent = new Agent({ store, fleet });
    if (opts.demo && !store.vehicles().length) { await agent.vehicles({ refresh: true }); await agent.snapshot({ vehicle_id: 'demo-model3', refresh: true }); }
    const input = { vehicle_id: opts.vehicle ?? store.getMeta('selected_vehicle'), limit: opts.limit === undefined ? 50 : Number(opts.limit) };
    const withBudget=async operation=>{
      if (opts.demo) return print(await operation());
      let result;
      try {result=await operation();}
      catch(error) {
        console.error(JSON.stringify({...failure(error),budget:await notifyBudget(store)}));
        process.exitCode=1;
        return;
      }
      print({...result,budget:await notifyBudget(store)});
    };
    switch (action) {
      case 'status': print({...agent.status(),budget:budgetStatus(store)}); break;
      case 'budget': {
        if (args[1]==='status') print(budgetStatus(store));
        else {
          check(args.length===3,'budget_argument_required');
          print(changeBudget(store,args[1],args[2],opts['user-confirmed']));
        }
        break;
      }
      case 'vehicles': await withBudget(()=>agent.vehicles({ refresh: opts.refresh })); break;
      case 'location': {
        const car = agent.vehicle(opts.vehicle);
        check(['on','off'].includes(args[1]),'location_on_or_off_required');
        const key = 'location:'+car.id;
        const enabled = args[1] === 'on';
        store.setMeta(key,enabled ? store.getMeta(key) || Date.now() : null);
        store.setMeta('uploaded:'+car.id,null);
        print({vehicle_id:car.id,location_enabled:enabled});
        break;
      }
      case 'select': print(agent.select(opts.vehicle)); break;
      case 'snapshot': await withBudget(()=>agent.snapshot({ vehicle_id: input.vehicle_id, refresh: opts.refresh })); break;
      case 'statistics': {
        check(auth && process.env.NVA_MUSE_DATA_ROOT,'use_live_muse_launcher');
        check(args.length===2 && args[1]==='sync','invalid_statistics_action');
        const car=agent.vehicle(opts.vehicle);
        print(await syncStatistics(store,car.id,readFileSync(resolve(process.env.NVA_MUSE_DATA_ROOT,'mobile-signing.pem'))));
        break;
      }
      case 'capacity': {
        check(auth && process.env.NVA_MUSE_DATA_ROOT,'use_live_muse_launcher');
        check(args.length===2 && (args[1]==='status' || (args[1]==='init' && opts.kwh!==undefined)),'invalid_capacity_action');
        const car=agent.vehicle(opts.vehicle);
        print(await originalCapacity(store,car.id,readFileSync(resolve(process.env.NVA_MUSE_DATA_ROOT,'mobile-signing.pem')),
          args[1]==='init'?Number(opts.kwh):undefined));
        break;
      }
      case 'summary': {
        check(auth && process.env.NVA_MUSE_DATA_ROOT,'use_live_muse_launcher');
        const car=agent.vehicle(input.vehicle_id);
        print(await historySummary(store,car.id,readFileSync(resolve(process.env.NVA_MUSE_DATA_ROOT,'mobile-signing.pem')),opts.from,opts.to));
        break;
      }
      case 'logs': print(agent.logs(input)); break;
      case 'export': {
        check(opts.out, 'output_path_required');
        const result = agent.logs(input);
        writeFileSync(resolve(opts.out), result.logs.map(log => JSON.stringify({ vehicle_id: input.vehicle_id, ...log, simulated: opts.demo })).join('\n') + (result.logs.length ? '\n' : ''), { flag: 'wx', mode: 0o600 });
        print({ exported: result.logs.length, file: resolve(opts.out), format: 'jsonl' }); break;
      }
      case 'prune': {
        const days = Number(opts.days); check(Number.isInteger(days) && days >= 1 && days <= 36500, 'invalid_days');
        const result = store.db.prepare('DELETE FROM logs WHERE at<?').run(store.now() - days * 86400000);
        print({ deleted: result.changes }); break;
      }
      case 'route':
        if(args[1]==='consent'){
          check(!opts.demo,'live_only');
          check(args.length===3 && opts.vehicle===undefined && opts.index===undefined,'invalid_radar_consent_action');
          print(radarConsent(store,args[2],opts['user-confirmed']));
        }
        else if(radarAll) { check(!opts.demo,'live_only'); print(await resolveRoute(agent,opts)); }
        else if(radar) { check(!opts.demo,'live_only'); print(await radarPlaces(opts,fetch,store)); }
        else if(args[1]==='search') { check(!opts.demo,'live_only'); print(await places(opts.destination,process.env.NVA_GOOGLE_PLACES_KEY)); }
        else if(args[1]==='run') await withBudget(()=>draft(agent,'run',opts));
        else print(draft(agent,args[1],opts));
        break;
      case 'schedule':
      case 'sync': {
        check((opts.demo && action==='schedule' && args[1]==='tick') || (auth && process.env.NVA_MUSE_DATA_ROOT), 'use_live_muse_launcher');
        const upload = vehicle => uploadHistory(store, vehicle,
          readFileSync(resolve(process.env.NVA_MUSE_DATA_ROOT, 'mobile-signing.pem')));
        const syncUsage=()=>uploadUsage(store,readFileSync(resolve(process.env.NVA_MUSE_DATA_ROOT,'mobile-signing.pem')));
        if (action === 'schedule' && args[1] === 'status') {
          print({defaults:defaults(store),...(store.getMeta('schedule') || {enabled:false}),budget:budgetStatus(store)});
          break;
        }
        check(store.lock('collection',120000 + 35000*(store.getMeta('schedule')?.vehicles?.length ?? 1)), 'schedule_busy');
        try {
          if (action === 'sync') {
            const result=await upload(agent.vehicle(input.vehicle_id).id);
            try { result.usage_result=result.uploaded>0 ? await syncUsage() : 'skipped'; }
            catch (error) { result.usage_result=failure(error).error; }
            print({...result,budget:await notifyBudget(store)});
          }
          else if (args[1] === 'defaults') print(setDefaults(store,opts));
          else if (args[1] === 'set') print(configure(store,agent,opts));
          else if (args[1] === 'tick') {
            print(await tick(store,agent,upload,syncUsage));
          }
          else if (args[1] === 'stop') {
            const stopped = {...store.getMeta('schedule'),enabled:false};
            store.setMeta('schedule',stopped);
            print(stopped);
          } else throw new AgentError('unknown_schedule_command');
        } finally { store.unlock('collection'); }
        break;
      }
      case 'auth':
        check(auth, 'demo_needs_no_auth');
        if (args[1] === 'mobile-start') {
          check(process.env.NVA_MUSE_DATA_ROOT, 'use_muse_launcher');
          const signingKey = readFileSync(resolve(process.env.NVA_MUSE_DATA_ROOT, 'mobile-signing.pem'));
          print(await startMobile(store, args[2], signingKey, process.env.NVA_ENABLE_COMMANDS === '1', store.vehicles().some(car=>store.getMeta('location:'+car.id))));
        } else if (args[1] === 'mobile-receive') print(await receiveMobile(store, auth));
        else if (args[1] === 'start') print(auth.start());
        else if (args[1] === 'complete') print(await auth.complete(await readSecretInput()));
        else if (args[1] === 'status') print(auth.status());
        else if (args[1] === 'logout') {
          const result = auth.logout(); store.db.prepare("UPDATE requests SET status='cancelled' WHERE status='pending'").run(); print(result);
        } else throw new AgentError('unknown_auth_command');
        break;
      case 'command':
        if (args[1]==='capability') await withBudget(()=>agent.capability(opts.vehicle));
        else if (args[1]==='history') print(agent.history(opts.vehicle,input.limit));
        else if (['request','run'].includes(args[1])) {
          const spec={ vehicle_id: opts.vehicle, command: opts.command, stops:opts.destination===undefined?undefined:[{label:opts.destination,place_id:opts['place-id'],lat:opts.lat,lon:opts.lon}], value:opts.value===undefined?undefined:Number(opts.value), idempotency_key: opts.key };
          if(args[1]==='run') await withBudget(()=>agent.run(spec));
          else print(agent.request(spec));
        }
        else if (args[1] === 'get') print(agent.getRequest({ request_id: args[2] }));
        else if (args[1] === 'cancel') print(agent.cancel({ request_id: args[2] }));
        else if (args[1] === 'execute') await withBudget(()=>agent.execute({ request_id: args[2], confirmation: opts.confirm, user_confirmed: opts['user-confirmed'] }));
        else throw new AgentError('unknown_command_action');
        break;
      case 'mcp': await runStdio(createDispatcher(agent, process.env)); break;
      default: throw new AgentError('unknown_command', 'Run nva --help for supported commands.');
    }
  } finally { store.close(); }
}
main().catch(error => { process.stderr.write(JSON.stringify(failure(error)) + '\n'); process.exitCode = 1; });
