import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../lib/store.js';
import {Agent} from '../lib/agent.js';
import {Fleet,DemoFleet} from '../lib/fleet.js';
import {controlArgs} from '../lib/commands.js';
import {draft,places,radarPlaces,radarConsent,resolveRoute} from '../lib/navigation.js';
import {catalog,validate} from '../lib/tools.js';

const vehicle='car',vin='5YJ3E1EA7KF000001',car={id:vehicle,name:'Mock',vin};
function fixture(t,live=false) {
  const dir=mkdtempSync(join(tmpdir(),'nva-controls-'));
  let now=Date.parse('2026-12-14T07:29:00+09:00');
  const store=new Store({directory:dir,key:randomBytes(32).toString('base64'),demo:!live,now:()=>now});
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
  const fleet=new DemoFleet(), calls=[];
  fleet.vehicles=async()=>[car];
  fleet.command=async (...args)=>{calls.push(args);return {simulated:true};};
  const agent=new Agent({store,fleet,env:{NVA_CONTROL_VEHICLES:vehicle}});
  store.putVehicle(car);
  return {agent,store,calls,advance:ms=>now+=ms};
}
const execute=(agent,r)=>agent.execute({request_id:r.request_id,confirmation:r.confirmation,user_confirmed:true});

test('new commands validate values, bind temperature to approval and reject parameter substitution',async t=>{
  const {agent,calls}=fixture(t);
  for(const [command,value,argv] of [['door_unlock',undefined,['unlock']],['trunk_open',undefined,['trunk-open']],
    ['frunk_open',undefined,['frunk-open']],['set_temps',22.5,['climate-set-temp','22.5C']],['set_charge_limit',80,['charging-set-limit','80']]]) {
    assert.deepEqual(controlArgs(command,value).argv,argv);
    const r=agent.request({vehicle_id:vehicle,command,value,idempotency_key:command});
    assert.equal(r.value,value);
    assert.equal(r.vin_tail,'000001');
    await assert.rejects(agent.execute({request_id:r.request_id,confirmation:r.confirmation}),{code:'confirmation_required'});
    assert.equal((await execute(agent,r)).status,'completed');
    await execute(agent,r);
  }
  assert.equal(calls.length,5);
  assert.equal(calls[3][2],22.5);
  assert.throws(()=>agent.request({vehicle_id:vehicle,command:'set_temps',value:23,idempotency_key:'set_temps'}),{code:'idempotency_conflict'});
  for (const [cmd,val] of [['set_temps',14],['set_temps',22.2],['set_charge_limit',80.1],['set_charge_limit',101],['door_unlock',1],['set_temps','22;']])
    assert.throws(()=>controlArgs(cmd,val));
  assert.equal(agent.history(vehicle).requests.length,5);
});

test('new installs have no control scheduler and immediate commands require approval',async t=>{
  const {agent,store,calls}=fixture(t);
  assert.equal(store.db.prepare("SELECT name FROM sqlite_master WHERE name='reservations'").get(),undefined);
  assert.equal(agent.runDue,undefined);
  const req=agent.request({vehicle_id:vehicle,command:'charge_start',idempotency_key:'charge'});
  await assert.rejects(agent.execute({request_id:req.request_id,confirmation:req.confirmation}),{code:'confirmation_required'});
  assert.equal(calls.length,0);
  assert.equal((await execute(agent,req)).status,'completed');
});

test('upgrade retires old plans without erasing history or changing collection settings',t=>{
  const directory=mkdtempSync(join(tmpdir(),'nva-upgrade-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const options={directory,demo:true,key:randomBytes(32).toString('base64')};
  const old=new Store(options);
  old.setMeta('schedule',{enabled:true,vehicles:[vehicle],read_minutes:1440});
  old.db.exec("CREATE TABLE reservations(status TEXT,next_at INTEGER); INSERT INTO reservations VALUES ('active',1),('pending',2),('paused',3),('finished',NULL)");
  old.close();
  for(let i=0;i<2;i++){
    const store=new Store(options);
    assert.deepEqual(store.db.prepare('SELECT status,next_at FROM reservations ORDER BY rowid').all().map(r=>[r.status,r.next_at]),
      [['cancelled',null],['cancelled',null],['cancelled',null],['finished',null]]);
    assert.deepEqual(store.getMeta('schedule'),{enabled:true,vehicles:[vehicle],read_minutes:1440});
    store.close();
  }
});

test('ordered route drafts require all place IDs, freeze approval and encrypt live destinations',async t=>{
  const {agent,store,advance}=fixture(t,true);
  const add=(destination,place_id,index)=>draft(agent,'add',{vehicle,destination,'place-id':place_id,index});
  add('서울역');add('부산역','placeB');
  const route=add('대전역','placeD','2');
  assert.deepEqual(route.via.map(p=>p.label),['서울역','대전역']);
  assert.equal(route.destination.label,'부산역');
  assert.throws(()=>draft(agent,'request',{vehicle,key:'nav',google:true}),{code:'resolve_all_google_place_ids'});
  draft(agent,'resolve',{vehicle,index:'1','place-id':'placeA'});
  const r=draft(agent,'request',{vehicle,key:'nav',google:true});
  assert.equal(controlArgs('navigate',undefined,r.stops).body.waypoints,'refId:placeA,refId:placeD,refId:placeB');
  const schema=catalog({}).find(t=>t.name==='request_command').inputSchema;
  validate(schema,{vehicle_id:vehicle,command:'navigate',idempotency_key:'a',stops:r.stops});
  assert.throws(()=>validate(schema,{vehicle_id:vehicle,command:'navigate',idempotency_key:'a',stops:[{label:'x',extra:true}]}));
  draft(agent,'remove',{vehicle,index:'1'});
  assert.throws(()=>draft(agent,'request',{vehicle,key:'nav',google:true}),{code:'idempotency_conflict'});
  assert.equal(agent.getRequest(r).stops[0].label,'서울역');
  assert.ok(store.db.prepare('SELECT details FROM command_details').get().details.startsWith('sealed:'));
  advance(1800001);
  assert.deepEqual(draft(agent,'show',{vehicle}).stops,[]);
  assert.throws(()=>controlArgs('navigate',undefined,[{label:'https://example.org/'}]));
  const matches=await places('대전역','fixture',async(url,opts)=>{
    assert.equal(JSON.parse(opts.body).textQuery,'대전역');
    return Response.json({places:[{id:'placeD',displayName:{text:'대전역'},formattedAddress:'대전'}]});
  });
  assert.equal(matches.candidates[0].place_id,'placeD');
});

test('Fleet checks signing requirement per VIN and never downgrades a failed pairing',async()=>{
  let required=true,paired=false;
  const sent=[],auth={accessToken:async()=>'test',config:()=>({audience:'https://mock.invalid'})};
  const fleet=new Fleet({auth,env:{NVA_ENABLE_COMMANDS:'1'},fetchImpl:async(url,o)=>{
    if(url.endsWith('fleet_status')) return Response.json({response:{vehicle_info:{[vin]:{vehicle_command_protocol_required:required}},
      key_paired_vins:paired?[vin]:[]}});
    if(url.includes('/vehicle_data?')) return Response.json({response:{vehicle_state:{rt:1}}});
    sent.push({url,body:JSON.parse(o.body)});
    return Response.json({response:{result:true}});
  }});
  await assert.rejects(fleet.prepareCommand(car,'door_unlock'),{code:'virtual_key_required'});
  paired=true;
  await assert.rejects(fleet.prepareCommand(car,'door_unlock'),{code:'command_setup_required'});
  required=undefined;
  await assert.rejects(fleet.prepareCommand(car,'set_temps'),{code:'unknown_command_protocol'});
  required=false;
  await assert.rejects(fleet.prepareCommand(car,'trunk_open'),{code:'trunk_not_confirmed_closed'});
  assert.equal(sent.length,0);
  const method=await fleet.prepareCommand(car,'set_charge_limit');
  await fleet.command(car,'set_charge_limit',75,method);
  assert.deepEqual(sent[0].body,{percent:75});
  await fleet.command(car,'navigate',undefined,await fleet.prepareCommand(car,'navigate'),Infinity,[{label:'서울역',place_id:'placeA'}]);
  assert.ok(sent[1].url.endsWith('/command/navigation_waypoints_request'));
  assert.deepEqual(sent[1].body,{waypoints:'refId:placeA'});
});

test('vehicle access is opt-in, approvals cannot follow a changed VIN or altered stored value',async t=>{
  const {agent,store,calls}=fixture(t,true);
  const input={vehicle_id:vehicle,command:'set_temps',value:22,idempotency_key:'x'};
  agent.env.NVA_CONTROL_VEHICLES='other';
  assert.throws(()=>agent.request(input),{code:'vehicle_control_not_enabled'});
  agent.env.NVA_CONTROL_VEHICLES=vehicle;
  const r=agent.request(input);
  store.db.prepare("UPDATE command_details SET details=json_set(details,'$.value',24)").run();
  await assert.rejects(execute(agent,r),{code:'request_binding_changed'});
  const next=agent.request({...input,idempotency_key:'y'});
  agent.fleet.vehicles=async()=>[{...car,vin:'5YJ3E1EA7KF000002'}];
  await assert.rejects(execute(agent,next),{code:'request_binding_changed'});
  assert.equal(calls.length,0);
});

test('single destination needs resolution and binds the chosen place ID to approval',async t=>{
  const {agent}=fixture(t);
  const raw=draft(agent,'add',{vehicle,destination:'중앙역'});
  assert.equal(raw.needs_resolution,true);
  assert.throws(()=>draft(agent,'request',{vehicle,key:'single'}),{code:'resolve_all_gps_coordinates'});
  const input={vehicle_id:vehicle,command:'navigate',idempotency_key:'single',stops:[{label:'중앙역'}]};
  assert.throws(()=>agent.request(input),{code:'resolve_all_google_place_ids'});
  assert.throws(()=>validate(catalog({}).find(t=>t.name==='request_command').inputSchema,input));
  const resolved=draft(agent,'resolve',{vehicle,index:'1',destination:'중앙역 · 안산시','place-id':'placeA'});
  assert.equal(resolved.needs_resolution,false);
  assert.throws(()=>draft(agent,'request',{vehicle,key:'single'}),{code:'google_place_ids_require_google_option'});
  const req=draft(agent,'request',{vehicle,key:'single',google:true});
  assert.deepEqual(req.stops,[{label:'중앙역 · 안산시',place_id:'placeA'}]);
  assert.throws(()=>agent.request({...input,stops:[{...req.stops[0],place_id:'placeB'}]}),{code:'idempotency_conflict'});
});

test('place search distinguishes missing, unique and ambiguous matches without selecting a branch',async()=>{
  const search=rows=>places('중앙역','fixture',async()=>Response.json({places:rows}));
  const first={id:'placeA',formattedAddress:'안산시',displayName:{text:'중앙역'}};
  assert.equal((await search([{id:'placeB'},{formattedAddress:'서울'}])).match_status,'no_match');
  assert.equal((await search([first,first])).match_status,'review_candidate');
  const many=await search([first,{...first,id:'placeB',formattedAddress:'부산시'}]);
  assert.equal(many.selection_required,true);
  assert.equal(many.match_status,'choose_candidate');
  assert.deepEqual(many.candidates.map(p=>p.label),['중앙역 · 안산시','중앙역 · 부산시']);
});

test('GPS is the default for one or more stops and blocks stale single commands',async t=>{
  const {agent,calls}=fixture(t);
  draft(agent,'add',{vehicle,destination:'A',lat:37.55,lon:126.97});
  const r=draft(agent,'request',{vehicle,key:'gps'});
  assert.deepEqual(controlArgs('navigate',undefined,r.stops).body,{lat:37.55,lon:126.97,order:0});
  const route=draft(agent,'add',{vehicle,destination:'B',lat:0,lon:-70});
  assert.equal(route.needs_resolution,false);
  assert.deepEqual(draft(agent,'request',{vehicle,key:'gps2'}).gps_orders,[0,2]);
  assert.throws(()=>draft(agent,'request',{vehicle,key:'wrong',google:true}),{code:'resolve_all_google_place_ids'});
  assert.throws(()=>draft(agent,'request',{vehicle,key:'both',gps:true,google:true}),{code:'conflicting_navigation_methods'});
  assert.deepEqual(draft(agent,'request',{vehicle,key:'gps2',gps:true}).gps_orders,[0,2]);
  const schema=catalog({}).find(t=>t.name==='request_command').inputSchema;
  const input={vehicle_id:vehicle,command:'navigate',idempotency_key:'gps2',stops:route.stops};
  validate(schema,input);
  assert.throws(()=>validate(schema,{...input,stops:[route.stops[0],{label:'C',place_id:'placeC'}]}),{code:'invalid_navigation_stops'});
  assert.throws(()=>agent.request({...input,stops:route.stops.toReversed()}),{code:'send_complete_draft_only'});
  for(const s of [{lat:90.1,lon:0},{lat:0,lon:181},{lat:NaN,lon:1},{lat:0},{lat:0,lon:1,place_id:'placeA'}]){
    assert.throws(()=>controlArgs('navigate',undefined,[{label:'B',...s}]));
  }
  await assert.rejects(execute(agent,r),{code:'send_complete_draft_only'});
  assert.equal(calls.length,0);
});

test('one ordered Tesla POST and no fallback on rejection',async()=>{
  const sent=[],auth={accessToken:async()=>'test',config:()=>({audience:'https://mock.invalid'})};
  const fleet=new Fleet({auth,env:{NVA_ENABLE_COMMANDS:'1'},fetchImpl:async(url,o)=>{
    sent.push([url.split('/').at(-1),JSON.parse(o.body)]);
    return Response.json({response:{result:sent.length!==3}});
  }});
  const send=stops=>fleet.command(car,'navigate',undefined,'fleet_api',Infinity,stops);
  const gps=[1,2].map(n=>({label:'point'+n,lat:n,lon:-n}));
  await assert.rejects(send([...gps,{label:'X',place_id:'placeX'}]),{code:'resolve_all_gps_coordinates'});
  assert.equal((await send(gps.slice(0,1))).accepted_stops,1);
  const ids=['A','C','B'].map(label=>({label,place_id:'place'+label}));
  assert.equal((await send(ids)).accepted_stops,3);
  await assert.rejects(send(ids),{code:'command_result_unknown'});
  const bundled=['navigation_waypoints_request',{waypoints:'refId:placeA,refId:placeC,refId:placeB'}];
  assert.deepEqual(sent,[['navigation_gps_request',{lat:1,lon:-1,order:0}],bundled,bundled]);
});

test('plan and private Radar lookups preserve order and prevent split sends',async t=>{
  const {agent,calls}=fixture(t);
  const opts={vehicle,'share-query':true},queries=[];
  const lookup=async(url,o)=>{
    const q=JSON.parse(o.body);
    queries.push(q);
    return Response.json({match_status:'review_candidate',place_id:'place'+q.query});
  };
  const plan=()=>draft(agent,'plan',{vehicle,destination:['A','C','B']});
  plan();
  assert.throws(plan,{code:'existing_draft_review_or_clear'});
  await assert.rejects(resolveRoute(agent,{vehicle},lookup),{code:'radar_query_consent_required'});
  draft(agent,'resolve',{vehicle,index:2,lat:37,lon:127});
  const r=await resolveRoute(agent,opts,lookup);
  assert.deepEqual(queries,[{query:'A'},{query:'C',lat:37,lon:127},{query:'B'}]);
  assert.equal(r.ready,true);
  assert.equal(r.destination.place_id,'placeB');
  for(const stops of [r.stops.slice(0,1),r.stops.toReversed()]){
    assert.throws(()=>agent.request({vehicle_id:vehicle,command:'navigate',idempotency_key:'split',stops}),{code:'send_complete_draft_only'});
  }
  assert.equal(calls.length,0);
  assert.throws(()=>draft(agent,'run',{vehicle,key:'all'}),{code:'google_place_ids_require_google_option'});
  assert.equal(calls.length,0);
  for(let i=0;i<2;i++)await draft(agent,'run',{vehicle,key:'all',google:true});
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0].at(-1),r.stops);
});

test('failed or stale Radar lookups cannot partially commit or send',async t=>{
  const {agent,calls}=fixture(t);
  const opts={vehicle,'share-query':true};
  const original=draft(agent,'plan',{vehicle,destination:['A','B']});
  let i=0;
  const match=()=>Response.json({match_status:'review_candidate',place_id:'placeA'});
  const r=await resolveRoute(agent,opts,async()=>i++?Response.json({match_status:'ambiguous'}):match());
  assert.equal(r.ready,false);
  assert.equal(r.index,2);
  await assert.rejects(resolveRoute(agent,opts,async()=>new Response(null,{status:429})),{code:'radar_rate_limited'});
  assert.deepEqual(draft(agent,'show',{vehicle}),original);
  await assert.rejects(resolveRoute(agent,opts,async()=>{
    draft(agent,'add',{vehicle,destination:'C'});
    return match();
  }),{code:'route_changed_or_expired'});
  assert.equal(draft(agent,'show',{vehicle}).destination.label,'C');
  assert.equal(calls.length,0);
});

test('direct user commands run once and all four opening commands wait for fresh confirmation',async t=>{
  const {agent,calls,advance}=fixture(t);
  for (const command of ['door_unlock','trunk_open','frunk_open','window_vent']){
    const before=calls.length;
    const input={vehicle_id:vehicle,command,idempotency_key:command};
    const r=await agent.run(input);
    assert.equal(r.requires_confirmation,true);
    assert.equal(r.status,'pending');
    await assert.rejects(agent.execute({request_id:r.request_id,confirmation:r.confirmation}),{code:'confirmation_required'});
    assert.equal(calls.length,before);
    await execute(agent,r);
    await agent.run(input);
    assert.equal(calls.length,before+1);
  }
  const pending=await agent.run({vehicle_id:vehicle,command:'window_vent',idempotency_key:'expire'});
  advance(300001);
  await assert.rejects(execute(agent,pending),{code:'request_expired'});
  for (const command of ['door_lock','auto_conditioning_start','auto_conditioning_stop','charge_start','charge_stop','set_temps','set_charge_limit','navigate']){
    const input={vehicle_id:vehicle,command,idempotency_key:command,value:command==='set_temps'?22:command==='set_charge_limit'?80:undefined,
      stops:command==='navigate'?[{label:'A',place_id:'placeA'}]:undefined};
    const before=calls.length;
    const r=await agent.run(input);
    assert.equal(r.requires_confirmation,false);
    assert.equal(r.status,'completed');
    await agent.run(input);
    assert.equal(calls.length,before+1);
  }
  assert.deepEqual(controlArgs('window_vent'),{argv:['windows-vent'],endpoint:'window_control',body:{command:'vent'}});
  assert.throws(()=>controlArgs('window_vent',1));
  assert.ok(!catalog({}).some(x=>x.name==='run_command'));
  assert.ok(catalog({NVA_EXPOSE_EXECUTE_TOOL:'1'}).some(x=>x.name==='run_command'));
});

test('Radar looks up individual stops with consent and preserves order without sharing the draft',async t=>{
  const {agent,calls}=fixture(t);
  const opts={vehicle,destination:'Station',lat:37,lon:127,key:'private'};
  let n=0;
  const request=async(url,init)=>{
    assert.equal(url,'https://naalab-radar.pages.dev/api/places');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers['X-NVA-Place-Consent'],'1');
    assert.deepEqual(JSON.parse(init.body),n?{query:'Cafe'}:{query:'Station',lat:37,lon:127});
    return Response.json({match_status:'review_candidate',place_id:'place'+(++n)});
  };
  await assert.rejects(radarPlaces(opts,request),/consent_required/);
  assert.equal(n,0);
  for(const point of [opts,{vehicle,destination:'Cafe'}]){
    const result=await radarPlaces({...point,'share-query':true},request);
    const route=draft(agent,'add',{vehicle,destination:point.destination,'place-id':result.place_id});
    assert.equal(controlArgs('navigate',undefined,route.stops).body.waypoints,n===1?'refId:place1':'refId:place1,refId:place2');
  }
  assert.equal(calls.length,0);
});
test('Radar failures never select a place or switch providers',async()=>{
  const opt={destination:'Station','share-query':true};
  for(const match_status of ['ambiguous','no_match']){
    assert.deepEqual(await radarPlaces(opt,async()=>Response.json({match_status,place_id:'wrong'})),{match_status});
  }
  for(const status of [429,503])await assert.rejects(radarPlaces(opt,async()=>new Response(null,{status})),/radar_/);
  await assert.rejects(radarPlaces(opt,async()=>Response.json({match_status:'review_candidate',place_id:'x,y'})),/invalid_place_id/);
});

test('Radar distinguishes HTTP and transport errors without disclosing raw errors',async()=>{
  const opts={destination:'Station','share-query':true};
  for(const [code,reply] of [
    ['radar_http_502',()=>new Response('private',{status:502})],
    ['invalid_radar_response',()=>new Response('private')],
    ['radar_timeout',()=>{throw new DOMException('private','TimeoutError')}],
    ['radar_dns_failed',()=>{throw new Error('private',{cause:{code:'ENOTFOUND'}})}],
    ['radar_connection_failed',()=>{throw new Error('private')}]
  ])await assert.rejects(radarPlaces(opts,reply),{code,message:code});
});

test('saved Radar permission spans drafts and revocation stops remaining lookups',async t=>{
  const {agent,store,calls}=fixture(t,true);
  const plan=()=>draft(agent,'plan',{vehicle,destination:['A','B']});
  plan();
  radarConsent(store,'allow',true);
  const match=async()=>Response.json({match_status:'review_candidate',place_id:'placeA'});
  assert.equal((await resolveRoute(agent,{vehicle},match)).ready,true);
  draft(agent,'clear',{vehicle});
  const original=plan();
  let n=0;
  await assert.rejects(resolveRoute(agent,{vehicle},async()=>{
    n++;
    radarConsent(store,'revoke');
    return match();
  }),{code:'radar_query_consent_required'});
  assert.equal(n,1);
  assert.deepEqual(draft(agent,'show',{vehicle}),original);
  assert.equal(calls.length,0);
});

test('GPS replaces then appends in order and counts each POST against the budget',async t=>{
  const {store}=fixture(t,true);
  const sent=[],auth={store,accessToken:async()=>'mock',config:()=>({audience:'https://mock.invalid'})};
  const fleet=new Fleet({auth,env:{NVA_ENABLE_COMMANDS:'1'},fetchImpl:async(url,opts)=>{
    assert.ok(url.endsWith('/command/navigation_gps_request'));
    assert.equal(opts.method,'POST');
    sent.push(JSON.parse(opts.body));
    return Response.json({response:{result:true}});
  }});
  const stops=[1,2,3,4].map(n=>({label:'point'+n,lat:n,lon:-n}));
  const send=()=>fleet.command(car,'navigate',undefined,'fleet_api',Infinity,stops);
  const result=await send();
  assert.equal(result.accepted_stops,4);
  assert.equal(result.guidance_verified,false);
  assert.deepEqual(sent,[{lat:1,lon:-1,order:0},{lat:2,lon:-2,order:2},{lat:3,lon:-3,order:2},{lat:4,lon:-4,order:2}]);
  assert.equal(store.db.prepare("SELECT total FROM api_counts WHERE category='command'").get().total,4);
  store.db.exec("UPDATE api_counts SET total=9997 WHERE category='command'");
  await assert.rejects(send(),{gpsAccepted:0});
  assert.equal(sent.length,4);
});

test('a failed second GPS POST stops the route, preserves progress and cannot be replayed',async t=>{
  const {agent}=fixture(t);
  let sent=0;
  const auth={accessToken:async()=>'mock',config:()=>({audience:'https://mock.invalid'})};
  const fleet=new Fleet({auth,env:{NVA_ENABLE_COMMANDS:'1'},fetchImpl:async()=>{
    sent++;
    if(sent===2)throw new Error('timeout');
    return Response.json({response:{result:true}});
  }});
  agent.fleet.command=(v,c,x,m,d,stops)=>fleet.command(v,c,x,'fleet_api',Infinity,stops);
  for(const n of [1,2,3])draft(agent,'add',{vehicle,destination:'stop'+n,lat:n,lon:-n});
  const run=key=>draft(agent,'run',{vehicle,key});
  const first=run('ordered');
  await assert.rejects(run('overlap'),{code:'navigation_in_progress'});
  const r=await first;
  assert.equal(r.status,'unknown');
  assert.equal(r.result.accepted_stops,1);
  assert.equal(r.result.stopped_at,2);
  assert.equal(r.result.retry_allowed,false);
  assert.equal((await run('ordered')).status,'unknown');
  assert.equal(sent,2);
});

test('demo CLI defaults to GPS, preserves --gps and requires --google for ID drafts',t=>{
  const dir=mkdtempSync(join(tmpdir(),'nva-route-cli-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL('../bin/nva.js',import.meta.url));
  const route=(action,...options)=>{
    const result=spawnSync(process.execPath,[cli,'--demo','--data-dir',dir,'route',action,'--vehicle','demo-model3',...options],{encoding:'utf8'});
    return JSON.parse(result.status===0?result.stdout:result.stderr);
  };
  for(const n of [1,2,3])route('add','--destination','Stop'+n,'--lat='+n,'--lon=-'+n);
  const gps=route('run','--key','gps');
  assert.equal(gps.status,'completed');
  assert.deepEqual(gps.gps_orders,[0,2,2]);
  assert.equal(route('run','--key','gps','--gps').request_id,gps.request_id);
  assert.equal(route('run','--key','both','--gps','--google').error,'conflicting_navigation_methods');
  route('clear');
  for(const n of [1,2])route('add','--destination','Stop'+n,'--place-id','place'+n);
  assert.equal(route('run','--key','ids').error,'google_place_ids_require_google_option');
  const google=route('run','--key','ids','--google');
  assert.equal(google.status,'completed');
  assert.deepEqual(google.stops.map(s=>s.place_id),['place1','place2']);
});
