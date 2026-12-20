import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Readable, Writable } from 'node:stream';
import { Store } from '../lib/store.js';
import { Auth } from '../lib/auth.js';
import { Agent } from '../lib/agent.js';
import { DemoFleet, Fleet } from '../lib/fleet.js';
import { safeState } from '../lib/common.js';
import { createDispatcher, runStdio } from '../lib/mcp.js';
import { catalog, validate } from '../lib/tools.js';
const root = fileURLToPath(new URL('..', import.meta.url));
const key = () => randomBytes(32).toString('base64');
function fixture(t, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'nva-test-')); let now = 1000000;
  const store = new Store({ directory, key: options.key || key(), demo: options.demo ?? true, now: () => now });
  const fleet = options.fleet || new DemoFleet(), env = options.env || {}, agent = new Agent({ store, fleet, env });
  t.after(() => { store.close(); rmSync(directory, { recursive: true, force: true }); });
  return { directory, store, fleet, agent, advance: ms => { now += ms; } };
}
async function seeded(t, options) { const f = fixture(t, options); await f.agent.vehicles({ refresh: true }); await f.agent.snapshot({ vehicle_id: 'demo-model3', refresh: true }); return f; }
const propose = agent => agent.request({ vehicle_id: 'demo-model3', command: 'door_lock', idempotency_key: 'test-request' });
const confirm = request => ({ request_id: request.request_id, confirmation: request.confirmation, user_confirmed: true });
function credentials() { return { NVA_CLIENT_ID: 'client-test', NVA_CLIENT_SECRET: 'secret-test', NVA_REDIRECT_URI: 'https://personal.example/callback', NVA_REGION: 'na' }; }

test('encrypted secrets persist, use authenticated encryption and enforce private permissions', t => {
  const vaultKey = key(), f = fixture(t, { key: vaultKey });
  f.store.setSecret('tokens', { access_token: 'access-secret-UNIQUE', refresh_token: 'refresh-secret-UNIQUE' });
  const bytes = readFileSync(join(f.directory, 'agent.sqlite'));
  assert.ok(!bytes.includes(Buffer.from('access-secret-UNIQUE')));
  assert.deepEqual(f.store.getSecret('tokens'), { access_token: 'access-secret-UNIQUE', refresh_token: 'refresh-secret-UNIQUE' });
  assert.equal(statSync(f.directory).mode & 0o777, 0o700);
  assert.equal(statSync(join(f.directory, 'agent.sqlite')).mode & 0o777, 0o600);
  const other = new Store({ directory: f.directory, key: vaultKey, demo: true });
  assert.equal(other.getSecret('tokens').access_token, 'access-secret-UNIQUE'); other.close();
  f.store.db.prepare("UPDATE secrets SET value=? WHERE key='tokens'").run(f.store.seal('other-name', { secret: 'wrong-aad' }));
  assert.throws(() => f.store.getSecret('tokens'), { code: 'vault_unlock_failed' });
});
test('invalid vault keys and demo/live database mixing fail closed', t => {
  const f = fixture(t);
  assert.throws(() => new Store({ directory: f.directory, demo: false }), { code: 'database_mode_mismatch' });
  assert.throws(() => new Store({ directory: f.directory, key: 'bad', demo: true }), { code: 'invalid_vault_key' });
});
test('OAuth state, redirect and app binding are validated; code is consumed once', async t => {
  const f = fixture(t, { demo: false }), env = credentials(); let calls = 0;
  const auth = new Auth(f.store, env, async (url, options) => {
    calls++; assert.equal(url, 'https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/token');
    assert.equal(options.body.get('code'), 'private-code'); assert.equal(options.redirect, 'error');
    return { ok: true, json: async () => ({ access_token: 'private-access', refresh_token: 'private-refresh', expires_in: 3600 }) };
  });
  const begin = auth.start(), state = new URL(begin.authorization_url).searchParams.get('state');
  await assert.rejects(auth.complete(`https://evil.example/callback?state=${state}&code=private-code`), { code: 'callback_mismatch' });
  await assert.rejects(auth.complete('https://personal.example/callback?state=bad&code=private-code'), { code: 'oauth_state_mismatch' });
  assert.equal(calls, 0);
  const result = await auth.complete(`https://personal.example/callback?state=${state}&code=private-code`);
  assert.equal(result.connected, true); assert.ok(!JSON.stringify(result).includes('private-access'));
  await assert.rejects(auth.complete(`https://personal.example/callback?state=${state}&code=private-code`), { code: 'oauth_state_expired' });
  assert.equal(calls, 1); assert.equal(await auth.accessToken(), 'private-access');
  env.NVA_CLIENT_ID = 'changed-client'; await assert.rejects(auth.accessToken(), { code: 'login_required' });
});
test('OAuth expires state and requests minimal scopes unless control enabled', async t => {
  const f = fixture(t, { demo: false }), env = credentials(), auth = new Auth(f.store, env);
  const a = new URL(auth.start().authorization_url);
  assert.ok(!a.searchParams.get('scope').includes('vehicle_cmds'));
  f.advance(600001);
  await assert.rejects(auth.complete('https://personal.example/callback?state=x&code=x'), { code: 'oauth_state_expired' });
  env.NVA_ENABLE_COMMANDS = '1'; assert.ok(new URL(auth.start().authorization_url).searchParams.get('scope').includes('vehicle_cmds'));
});
test('refresh rotates tokens under SQLite lock and never returns refresh token', async t => {
  const f = fixture(t, { demo: false }), env = credentials(); let calls = 0;
  let release; const barrier = new Promise(resolve => { release = resolve; });
  const auth = new Auth(f.store, env, async (_url, options) => {
    calls++; assert.equal(options.body.get('refresh_token'), 'old-refresh'); await barrier;
    return { ok: true, json: async () => ({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 }) };
  });
  f.store.setSecret('tokens', { access_token: 'old', refresh_token: 'old-refresh', expires_at: 1, binding: auth.binding() });
  const first = auth.accessToken();
  await assert.rejects(auth.accessToken(), { code: 'auth_busy' });
  release(); assert.equal(await first, 'new-access');
  assert.equal(f.store.getSecret('tokens').refresh_token, 'new-refresh');
  assert.equal(await auth.accessToken(), 'new-access'); assert.equal(calls, 1);
});
test('OAuth rejects secret-bearing failures without echoing provider output', async t => {
  const f = fixture(t, { demo: false });
  const auth = new Auth(f.store, credentials(), async () => ({ ok: false, text: async () => 'access-token-DO-NOT-PRINT' }));
  await assert.rejects(auth.exchange({ code: 'secret' }), e => e.code === 'oauth_exchange_failed' && !e.message.includes('DO-NOT-PRINT'));
});
test('cached reads make no network calls, snapshots persist and exclude location or tokens', async t => {
  let reads = 0; const fleet = new DemoFleet(); fleet.snapshot = async () => { reads++; return { battery_level: 72, latitude: 10, token: 'secret', nested: { private: true } }; };
  const f = await seeded(t, { fleet });
  const read = await f.agent.snapshot({ vehicle_id: 'demo-model3' }); assert.deepEqual(read.state, { battery_level: 72, fsd_version:null }); assert.equal(reads, 1);
  assert.deepEqual(f.agent.logs({ vehicle_id: 'demo-model3' }).logs[0].state, { battery_level: 72, fsd_version:null });
  await f.agent.vehicles({ refresh: true }); assert.equal((await f.agent.snapshot({ vehicle_id: 'demo-model3' })).collected_at, 1000000);
  assert.throws(() => f.agent.logs({ vehicle_id: 'other', limit: 10 }), { code: 'vehicle_not_found' });
  assert.throws(() => f.agent.logs({ vehicle_id: 'demo-model3', limit: 1001 }), { code: 'invalid_limit' });
});
test('command proposal is idempotent, exact-action bound and never executes', async t => {
  let calls = 0; const f = await seeded(t); f.fleet.command = async () => { calls++; };
  const a = propose(f.agent), b = propose(f.agent); assert.equal(a.request_id, b.request_id); assert.equal(calls, 0);
  assert.throws(() => f.agent.request({ vehicle_id: 'demo-model3', command: 'charge_start', idempotency_key: 'test-request' }), { code: 'idempotency_conflict' });
  assert.throws(() => f.agent.request({ vehicle_id: 'demo-model3', command: 'drive', idempotency_key: 'different' }), { code: 'unsupported_command' });
});
test('execution requires exact confirmation, expiration and command setup', async t => {
  const f = await seeded(t), c = propose(f.agent);
  await assert.rejects(f.agent.execute({ request_id: c.request_id }), { code: 'confirmation_required' });
  await assert.rejects(f.agent.execute({ ...confirm(c), confirmation: 'wrong' }), { code: 'confirmation_required' });
  f.advance(300001); await assert.rejects(f.agent.execute(confirm(c)), { code: 'request_expired' });
});
test('cancelled requests stay cancelled and cannot execute', async t => {
  const f = await seeded(t), c = propose(f.agent);
  f.agent.cancel({ request_id: c.request_id }); assert.equal((await f.agent.execute(confirm(c))).status, 'cancelled');
});
test('two independent SQLite connections cannot execute the same command twice', async t => {
  const f = await seeded(t); let calls = 0;
  const store2 = new Store({ directory: f.directory, demo: true }); t.after(() => store2.close());
  f.fleet.command = async () => { calls++; return { accepted: true }; };
  const other = new Agent({ store: store2, fleet: f.fleet, env: {} }), c = propose(f.agent);
  await Promise.all([f.agent.execute(confirm(c)), other.execute(confirm(c))]);
  assert.equal(calls, 1); assert.equal((await other.execute(confirm(c))).status, 'completed');
});
test('uncertain commands are never retried and provider secrets are withheld', async t => {
  const f = await seeded(t); let calls = 0;
  f.fleet.command = async () => { calls++; throw Error('token-secret'); }; const c = propose(f.agent);
  const result = await f.agent.execute(confirm(c)); assert.equal(result.status, 'unknown'); assert.ok(!JSON.stringify(result).includes('token-secret'));
  await f.agent.execute(confirm(c)); assert.equal(calls, 1);
});
test('live execution refreshes authorization and blocks a removed vehicle', async t => {
  const fleet = new DemoFleet(), f = await seeded(t, { fleet, demo: false }), c = propose(f.agent);
  fleet.vehicles = async () => []; let executed = false; fleet.command = async () => { executed = true; };
  await assert.rejects(f.agent.execute(confirm(c)), { code: 'vehicle_not_found' }); assert.equal(executed, false);
});
test('Fleet reads use fixed Tesla origin, no wake, and project sensitive fields out', async () => {
  const seen = [], fleet = new Fleet({ auth: { accessToken: async () => 'private-access', config: () => ({ audience: 'https://fleet-api.prd.na.vn.cloud.tesla.com' }) }, fetchImpl: async (url, options) => {
    seen.push({ url, options }); return { ok: true, json: async () => ({ response: { charge_state: { battery_level: 73 }, drive_state: { latitude: 10 }, vehicle_state: { locked: true, secret: 'NO' } } }) };
  } });
  assert.deepEqual(await fleet.snapshot({ vin: '5YJ3E1EA7KF000001' }), { battery_level: 73, locked: true });
  assert.ok(seen[0].url.startsWith('https://fleet-api.prd.na.vn.cloud.tesla.com/api/1/vehicles/')); assert.ok(!seen[0].url.includes('wake'));
  await assert.rejects(fleet.snapshot({ vin: '../bad' }), { code: 'invalid_vehicle' });
});
test('local signed helper uses allowlist, no shell or token argv, cleans temporary tokens', async t => {
  const f = fixture(t), binary = join(f.directory, 'tesla-control'), privateKey = join(f.directory, 'key.pem');
  writeFileSync(binary, 'test-helper', { mode: 0o700 }); writeFileSync(privateKey, 'private-key', { mode: 0o600 });
  let tokenFile; const env = { NVA_ENABLE_COMMANDS: '1', NVA_CONTROL_BIN: binary, NVA_COMMAND_KEY_FILE: privateKey, TESLA_VERBOSE: '1', NVA_CLIENT_SECRET: 'should-not-inherit' };
  const fleet = new Fleet({ env, auth: { accessToken: async () => 'private-oauth' }, run: async (bin, args, options) => {
    assert.equal(bin, binary); assert.equal(args.at(-1), 'lock'); tokenFile = args[args.indexOf('-token-file') + 1];
    assert.equal(readFileSync(tokenFile, 'utf8'), 'private-oauth'); assert.ok(!args.includes('private-oauth'));
    assert.equal(options.env.TESLA_VERBOSE, undefined); assert.equal(options.env.NVA_CLIENT_SECRET, undefined); assert.equal(options.shell, undefined);
  } });
  assert.deepEqual(await fleet.command({ vin: '5YJ3E1EA7KF000001' }, 'door_lock'), { accepted: true, simulated: false });
  assert.equal(existsSync(tokenFile), false);
  await assert.rejects(fleet.command({}, 'drive'), { code: 'unsupported_command' });
  env.NVA_ENABLE_COMMANDS = '0'; await assert.rejects(fleet.command({}, 'door_lock'), { code: 'commands_disabled' });
});
test('MCP execution is hidden by default and input validation prevents escalation', async t => {
  const f = await seeded(t), dispatch = createDispatcher(f.agent, {});
  assert.ok(!catalog({}).some(t => t.name === 'execute_command'));
  assert.ok(catalog({ NVA_EXPOSE_EXECUTE_TOOL: '1' }).some(t => t.name === 'execute_command'));
  await dispatch({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
  const call = params => dispatch({ jsonrpc: '2.0', id: 2, method: 'tools/call', params });
  assert.equal((await call({ name: 'execute_command', arguments: {} })).error.code, -32602);
  assert.equal((await call({ name: 'get_vehicle', arguments: { vehicle_id: 'demo-model3', owner: 'bob' } })).error.code, -32602);
  assert.equal((await call({ name: 'list_vehicles', arguments: {} })).result.structuredContent.vehicles[0].id, 'demo-model3');
  assert.equal(await dispatch({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
});
test('bounded MCP framing recovers after oversized and malformed input', async () => {
  let output = ''; const sink = new Writable({ write(chunk, _encoding, next) { output += chunk; next(); } });
  const data = 'x'.repeat(70000) + '\n{bad}\n{"jsonrpc":"2.0","id":1,"method":"ping"}\n';
  await runStdio(createDispatcher({}, {}), Readable.from([data.slice(0, 40000), data.slice(40000)]), sink);
  const rows = output.trim().split('\n').map(JSON.parse); assert.equal(rows.length, 3); assert.equal(rows[0].error.message, 'Message too large'); assert.deepEqual(rows[2].result, {});
});
test('real CLI and MCP subprocesses run with no dependency installation', t => {
  const f = fixture(t), directory = join(f.directory, 'cli');
  const run = args => spawnSync(process.execPath, [join(root, 'bin/nva.js'), '--demo', '--data-dir', directory, ...args], { encoding: 'utf8', cwd: root });
  assert.equal(run(['vehicles']).status, 0);
  const logs = run(['logs', '--vehicle', 'demo-model3']); assert.equal(JSON.parse(logs.stdout).logs.length, 1);
  const out = join(f.directory, 'export.jsonl'); assert.equal(run(['export', '--vehicle', 'demo-model3', '--out', out]).status, 0); assert.equal(run(['export', '--vehicle', 'demo-model3', '--out', out]).status, 1);
  const child = spawnSync(process.execPath, [join(root, 'bin/nva.js'), '--demo', '--data-dir', directory, 'mcp'], { encoding: 'utf8', input: '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25"}}\n{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n' });
  assert.equal(child.status, 0); const rows = child.stdout.trim().split('\n').map(JSON.parse); assert.equal(rows[1].result.tools.length, 6);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'))); assert.deepEqual(pkg.dependencies, {});
});

test('Tesla cached reads never wake, honor block times, ignore GPS and only queue history changes',async t=>{
  let status=200;
  const requests=[];
  const car={id:'cached',vin:'5YJ3E1EA7KF000001',name:'Car',connectivity:'asleep'};
  const data={charge_state:{timestamp:950000,battery_level:70,charging_state:'Charging'},
    vehicle_state:{timestamp:960000,odometer:100},drive_state:{latitude:30,longitude:10}};
  const f=fixture(t,{fleet:new Fleet({auth:{accessToken:async()=>'fixture',config:()=>({audience:'https://example.invalid'})},
    fetchImpl:async url=>{requests.push(url);return Response.json({response:data},{status});}})});
  f.store.putVehicle(car);
  f.store.setMeta('location:cached',1);
  const read=()=>f.agent.snapshot({vehicle_id:'cached',refresh:true});
  const a=await read();
  assert.equal(a.source,'tesla_cached');
  assert.equal(a.collected_at,960000);
  assert.equal(a.field_times.battery_level,950000);
  assert.equal(a.queued,true);
  assert.equal(a.state.latitude,undefined);
  assert.equal(f.store.logs('cached',1)[0].at,960000);
  assert.equal((await read()).queued,false);
  data.charge_state.timestamp=970000;
  assert.equal((await read()).queued,false);
  data.charge_state={battery_level:50,timestamp:940000};
  data.vehicle_state={timestamp:980000,odometer:110};
  const b=await read();
  assert.equal(b.state.battery_level,70);
  assert.equal(b.state.odometer,110);
  assert.equal(b.queued,true);
  for (status of [404,412]) {
    const local=await read();
    assert.equal(local.source,'last_collected_snapshot');
    assert.equal(local.collected_at,980000);
    assert.equal(local.queued,false);
  }
  for (status of [401,403,429,500]) await assert.rejects(read());
  assert.equal(f.store.logs('cached',10).length,2);
  assert.ok(requests.every(url=>url.endsWith('/'+car.vin+'/vehicle_data_cached')));
});

test('live 408 falls back to Tesla cache once, never masks a denied read',async t=>{
  const urls=[];
  let code=408;
  const f=fixture(t,{fleet:new Fleet({auth:{accessToken:async()=>'fixture',config:()=>({audience:'https://example.invalid'})},
    fetchImpl:async url=>{
      urls.push(url);
      return url.endsWith('/vehicle_data_cached') ? Response.json({response:{charge_state:{timestamp:950000,battery_level:0}}})
        : new Response(null,{status:code});
    }})});
  f.store.putVehicle({id:'car',vin:'5YJ3E1EA7KF000001',connectivity:'online'});
  const read=()=>f.agent.snapshot({vehicle_id:'car',refresh:true});
  assert.equal((await read()).state.battery_level,0);
  assert.equal(urls.length,2);
  code=403;
  await assert.rejects(read(),{code:'fleet_request_failed'});
  assert.equal(urls.length,3);
});

test('explicit FSD version only, no extra request or firmware inference',async t=>{
  let calls=0, vehicle_state={self_driving_software_version:'v14.2.1',car_version:'2026.44.3',odometer:100};
  const f=fixture(t,{fleet:new Fleet({auth:{accessToken:async()=>'test',config:()=>({audience:'https://example.invalid'})},
    fetchImpl:async url=>{calls++;assert.match(url,/vehicle_data[?]/);return Response.json({response:{vehicle_state}});}})});
  f.store.putVehicle({id:'one',vin:'5YJ3E1EA7KF000001',connectivity:'online'});
  const read=()=>f.agent.snapshot({vehicle_id:'one',refresh:true});
  assert.equal((await read()).state.fsd_version,'v14.2.1');
  assert.equal((await read()).queued,false);
  vehicle_state.self_driving_software_version='14.3';
  assert.equal((await read()).queued,true);
  delete vehicle_state.self_driving_software_version;
  const missing=await read();
  assert.equal(missing.state.fsd_version,null);
  assert.equal(missing.queued,true);
  vehicle_state.fsd_version='<script>';
  assert.equal((await read()).queued,false);
  assert.equal(calls,5);
});
test('cached FSD respects vehicle block time and clears on newer missing version',async t=>{
  let vehicle_state={timestamp:950000,SelfDrivingSoftwareVersion:'14.2',odometer:100};
  const f=fixture(t,{fleet:new Fleet({auth:{accessToken:async()=>'test',config:()=>({audience:'https://example.invalid'})},
    fetchImpl:async url=>{assert.match(url,/vehicle_data_cached$/);return Response.json({response:{vehicle_state}});}})});
  f.store.putVehicle({id:'one',vin:'5YJ3E1EA7KF000001',connectivity:'asleep'});
  const read=()=>f.agent.snapshot({vehicle_id:'one',refresh:true});
  assert.equal((await read()).state.fsd_version,'14.2');
  vehicle_state={timestamp:940000,odometer:100};
  assert.equal((await read()).state.fsd_version,'14.2');
  vehicle_state.timestamp=960000;
  assert.equal((await read()).state.fsd_version,null);
  assert.equal((await read()).queued,false);
});

test('specs share the live read, survive partial and cached updates, and queue only changes',async t=>{
  const car={id:'spec-car',vin:'LRWYGDEE0SC000001',connectivity:'online'};
  let calls=0,config={car_type:'modely',trim_badging:'Long Range',exterior_color:'PearlWhite',
    wheel_type:'Gemini19',vin:car.vin,internal:'do not store'};
  const f=fixture(t,{fleet:new Fleet({auth:{accessToken:async()=>'test',config:()=>({audience:'https://example.invalid'})},
    fetchImpl:async url=>{
      calls++;
      if(url.endsWith('vehicle_data_cached'))return Response.json({response:{charge_state:{timestamp:1000090,battery_level:61}}});
      assert.match(new URL(url).searchParams.get('endpoints'),/;vehicle_config/);
      return Response.json({response:{charge_state:{battery_level:60},vehicle_config:config}});
    }})});
  f.store.putVehicle(car);
  const read=()=>f.agent.snapshot({vehicle_id:car.id,refresh:true});
  const first=await read();
  assert.equal(calls,1);
  assert.deepEqual(first.detected_specs,{model:'Model Y',year:'2025',plant:'Shanghai',trim:'Long Range',color:'PearlWhite',wheels:'Gemini19'});
  assert.doesNotMatch(JSON.stringify(first),/LRW|do not store/);
  assert.equal((await read()).queued,false);
  config={trim_badging:'Performance',wheel_type:'<script>'};
  f.advance(100);
  const changed=await read();
  assert.equal(changed.queued,true);
  assert.deepEqual(changed.detected_specs,{...first.detected_specs,trim:'Performance'});
  f.store.putVehicle({...f.store.vehicle(car.id),connectivity:'asleep'});
  assert.deepEqual((await read()).detected_specs,changed.detected_specs);
  assert.equal(calls,4);
});

function tokenFixture(t,exchange){
  const f=fixture(t,{demo:false});
  const refreshes=[];
  const auth=new Auth(f.store,credentials(),async(url,opts)=>{
    refreshes.push(Object.fromEntries(opts.body));
    return exchange?exchange():Response.json({access_token:'renewed',refresh_token:'rotated',expires_in:3600});
  });
  f.store.setSecret('tokens',{access_token:'original',refresh_token:'refresh',binding:auth.binding(),expires_at:f.store.now()+3600000});
  return {...f,auth,refreshes};
}

test('early 401 rotates once, repeats the identical GET and reuses the new access token',async t=>{
  const {auth,store,refreshes}=tokenFixture(t);
  const seen=[];
  const fleet=new Fleet({auth,fetchImpl:async(url,opts)=>{
    seen.push([url,opts.headers.authorization]);
    return seen.length===1?new Response(null,{status:401}):Response.json({response:[]});
  }});
  await fleet.vehicles();
  await fleet.vehicles();
  assert.deepEqual(refreshes,[{grant_type:'refresh_token',client_id:'client-test',refresh_token:'refresh'}]);
  assert.deepEqual(seen.map(x=>x[1]),['Bearer original','Bearer renewed','Bearer renewed']);
  assert.equal(new Set(seen.map(x=>x[0])).size,1);
  assert.equal(store.getSecret('tokens').refresh_token,'rotated');
  assert.equal(store.db.prepare("SELECT total FROM api_counts WHERE category='list'").get().total,3);
});

test('read-only fleet_status can recover from a 401 without resending any vehicle command',async t=>{
  const {auth,refreshes}=tokenFixture(t);
  const vin='5YJ3E1EA7KF000001',seen=[];
  const fleet=new Fleet({auth,env:{NVA_ENABLE_COMMANDS:'1'},fetchImpl:async(url,opts)=>{
    seen.push([url,opts.body,opts.headers.Authorization]);
    if(seen.length===2)return Response.json({response:{vehicle_info:{[vin]:{vehicle_command_protocol_required:false}}}});
    return new Response(null,{status:401});
  }});
  assert.equal((await fleet.capability({vin})).method,'fleet_api');
  assert.deepEqual(seen[0].slice(0,2),seen[1].slice(0,2));
  assert.equal(seen[1][2],'Bearer renewed');
  await assert.rejects(fleet.command({vin},'door_lock',undefined,'fleet_api'),{code:'command_result_unknown'});
  assert.equal(seen.length,3);
  assert.equal(refreshes.length,1);
});

test('second 401, forbidden, throttling, refresh rejection and network errors stop without loops',async t=>{
  for(const status of [401,403,429,500,0]){
    const {auth,refreshes}=tokenFixture(t);
    let count=0;
    const fleet=new Fleet({auth,fetchImpl:async()=>{
      count++;
      if(!status)throw Error('offline');
      return new Response(null,{status});
    }});
    await assert.rejects(fleet.vehicles(),{code:({401:'login_required',403:'fleet_request_failed',429:'rate_limited',500:'fleet_request_failed',0:'fleet_network_error'})[status]});
    assert.equal(count,status===401?2:1);
    assert.equal(refreshes.length,status===401?1:0);
  }
  const {auth,refreshes}=tokenFixture(t,()=>Response.json({error:'invalid_grant',details:'private'},{status:400}));
  let calls=0;
  const fleet=new Fleet({auth,fetchImpl:async()=>{calls++;return new Response(null,{status:401});}});
  await assert.rejects(fleet.vehicles(),e=>e.code==='login_required'&&!e.message.includes('private'));
  assert.equal(calls,1);
  assert.equal(refreshes.length,1);
});

test('delayed 401 can reuse a peer refresh but cannot cross a new sign-in',async t=>{
  const {auth,refreshes,store}=tokenFixture(t);
  const session=auth.session();
  await auth.accessToken('original',session);
  assert.equal(await auth.accessToken('original',session),'renewed');
  assert.equal(refreshes.length,1);
  store.setSecret('tokens',{binding:auth.binding(),access_token:'other',expires_at:store.now()+3600000});
  await assert.rejects(auth.accessToken('renewed',session),{code:'login_required'});
});

test('GPS refreshes between pins without replaying an accepted point',async t=>{
  const {auth,refreshes,advance}=tokenFixture(t);
  const seen=[];
  const fleet=new Fleet({auth,env:{NVA_ENABLE_COMMANDS:'1'},fetchImpl:async(url,opts)=>{
    seen.push([JSON.parse(opts.body).order,opts.headers.Authorization]);
    advance(3550000);
    return Response.json({response:{result:true}});
  }});
  const stops=[1,2].map(n=>({label:'stop'+n,lat:n,lon:n}));
  await fleet.command({vin:'5YJ3E1EA7KF000001'},'navigate',undefined,'fleet_api',Infinity,stops);
  assert.deepEqual(seen,[[0,'Bearer original'],[2,'Bearer renewed']]);
  assert.equal(refreshes.length,1);
});

test('a 401 that consumes the remaining read budget cannot trigger another call',async t=>{
  const {auth,store,refreshes}=tokenFixture(t);
  const {countUsage}=await import('../lib/usage.js');
  countUsage(store,'list');
  store.db.exec("UPDATE api_counts SET total=4999 WHERE category='list'");
  let calls=0;
  const fleet=new Fleet({auth,fetchImpl:async()=>{calls++;return new Response(null,{status:401});}});
  await assert.rejects(fleet.vehicles(),{code:'monthly_limit_paused'});
  assert.equal(calls,1);
  assert.equal(refreshes.length,0);
});
