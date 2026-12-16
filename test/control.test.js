import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../lib/store.js';
import {Agent} from '../lib/agent.js';
import {Fleet,DemoFleet} from '../lib/fleet.js';
import {controlArgs} from '../lib/commands.js';
import {listPlans,proposePlan,changePlan} from '../lib/reservations.js';
import {draft,places} from '../lib/navigation.js';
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
const approve=(a,p)=>changePlan(a,'approve',p.id,{confirm:p.confirmation,'user-confirmed':true});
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

test('KST weekday approval runs only on due ticks, skips late slots and respects cancellation',async t=>{
  const {agent,store,advance,calls}=fixture(t);
  const args={vehicle,key:'a',command:'set_temps',value:'21',time:'07:30',days:'1,2,3,4,5'};
  const plan=proposePlan(agent,args);
  assert.throws(()=>changePlan(agent,'approve',plan.id,{confirm:plan.confirmation}),{code:'confirmation_required'});
  assert.throws(()=>proposePlan(agent,{...args,time:'07:31'}),{code:'idempotency_conflict'});
  assert.deepEqual(await agent.runDue(),[]);
  const active=approve(agent,plan);
  assert.equal(active.next_at,store.now()+60000);
  advance(60000);
  assert.equal((await agent.runDue())[0].status,'completed');
  assert.deepEqual(await agent.runDue(),[]);
  advance(86400000);
  assert.equal((await agent.runDue())[0].status,'completed');
  advance(86400000+300000);
  assert.equal((await agent.runDue())[0].status,'missed');
  changePlan(agent,'cancel',plan.id);
  assert.equal(listPlans(store).length,0);
  advance(86400000-300000);
  assert.deepEqual(await agent.runDue(),[]);
  assert.equal(calls.length,2);
});

test('one-time reservations deny access and navigation commands, never retry uncertain outcomes',async t=>{
  const {agent,advance,calls}=fixture(t);
  const opts={vehicle,at:'2026-12-14T07:30',key:'job'};
  for (const command of ['door_unlock','door_lock','trunk_open','frunk_open','navigate','drive'])
    assert.throws(()=>proposePlan(agent,{...opts,command}),{code:'command_not_schedulable'});
  const p=proposePlan(agent,{...opts,command:'charge_start'});
  approve(agent,p);
  agent.fleet.command=async()=>{calls.push(1);throw Error();};
  advance(60000);
  assert.equal((await agent.runDue())[0].status,'unknown');
  assert.deepEqual(await agent.runDue(),[]);
  assert.equal(calls.length,1);
});

test('uncertain recurring command pauses before the next weekday',async t=>{
  const {agent,store,advance}=fixture(t);
  const p=proposePlan(agent,{vehicle,key:'repeat',command:'charge_start',time:'07:30',days:'1,2'});
  approve(agent,p);
  agent.fleet.command=async()=>{throw Error();};
  advance(60000);
  assert.equal((await agent.runDue())[0].status,'unknown');
  assert.equal(listPlans(store)[0].status,'paused');
  advance(86400000);
  assert.deepEqual(await agent.runDue(),[]);
  changePlan(agent,'cancel',p.id);
  assert.deepEqual(listPlans(store),[]);
});

test('ordered route drafts require all place IDs, freeze approval and encrypt live destinations',async t=>{
  const {agent,store,advance}=fixture(t,true);
  const add=(destination,place_id,index)=>draft(agent,'add',{vehicle,destination,'place-id':place_id,index});
  add('서울역');add('부산역','placeB');
  const route=add('대전역','placeD','2');
  assert.deepEqual(route.via.map(p=>p.label),['서울역','대전역']);
  assert.equal(route.destination.label,'부산역');
  assert.throws(()=>draft(agent,'request',{vehicle,key:'nav'}),{code:'resolve_all_google_place_ids'});
  draft(agent,'resolve',{vehicle,index:'1','place-id':'placeA'});
  const r=draft(agent,'request',{vehicle,key:'nav'});
  assert.equal(controlArgs('navigate',undefined,r.stops).body.waypoints,'refId:placeA,refId:placeD,refId:placeB');
  const schema=catalog({}).find(t=>t.name==='request_command').inputSchema;
  validate(schema,{vehicle_id:vehicle,command:'navigate',idempotency_key:'a',stops:r.stops});
  assert.throws(()=>validate(schema,{vehicle_id:vehicle,command:'navigate',idempotency_key:'a',stops:[{label:'x',extra:true}]}));
  draft(agent,'remove',{vehicle,index:'1'});
  assert.throws(()=>draft(agent,'request',{vehicle,key:'nav'}),{code:'idempotency_conflict'});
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
  assert.throws(()=>draft(agent,'request',{vehicle,key:'single'}),{code:'resolve_all_google_place_ids'});
  const input={vehicle_id:vehicle,command:'navigate',idempotency_key:'single',stops:[{label:'중앙역'}]};
  assert.throws(()=>agent.request(input),{code:'resolve_all_google_place_ids'});
  assert.throws(()=>validate(catalog({}).find(t=>t.name==='request_command').inputSchema,input));
  const resolved=draft(agent,'resolve',{vehicle,index:'1',destination:'중앙역 · 안산시','place-id':'placeA'});
  assert.equal(resolved.needs_resolution,false);
  const req=draft(agent,'request',{vehicle,key:'single'});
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

test('Muse coordinates work without a Google key and approval binds the exact ordered points',async t=>{
  const {agent}=fixture(t);
  draft(agent,'add',{vehicle,destination:'A'});
  const single=draft(agent,'resolve',{vehicle,index:1,lat:37.55,lon:126.97});
  assert.equal(single.needs_resolution,false);
  const r=draft(agent,'request',{vehicle,key:'gps'});
  assert.deepEqual(controlArgs('navigate',undefined,r.stops).points,[{lat:37.55,lon:126.97,order:1}]);
  draft(agent,'add',{vehicle,destination:'B',lat:0,lon:-70});
  assert.throws(()=>draft(agent,'request',{vehicle,key:'gps'}),{code:'idempotency_conflict'});
  const route=draft(agent,'request',{vehicle,key:'gps2'});
  const schema=catalog({}).find(t=>t.name==='request_command').inputSchema;
  validate(schema,{vehicle_id:vehicle,command:'navigate',idempotency_key:'gps2',stops:route.stops});
  for(const s of [{lat:90.1,lon:0},{lat:0,lon:181},{lat:NaN,lon:1},{lat:0},{lat:0,lon:1,place_id:'placeA'},{place_id:'placeB'}]){
    assert.throws(()=>controlArgs('navigate',undefined,[...r.stops,{label:'B',...s}]));
  }
  assert.equal((await execute(agent,route)).status,'completed');
});

test('GPS orders commands and stops on first unconfirmed response without text fallback',async()=>{
  const sent=[],auth={accessToken:async()=>'test',config:()=>({audience:'https://mock.invalid'})};
  const fleet=new Fleet({auth,env:{NVA_ENABLE_COMMANDS:'1'},fetchImpl:async(url,o)=>{
    assert.ok(url.endsWith('/command/navigation_gps_request'));
    sent.push(JSON.parse(o.body));
    return Response.json({response:{result:sent.length!==2}});
  }});
  const stops=[1,2,3].map(n=>({label:'point'+n,lat:n,lon:-n}));
  await assert.rejects(fleet.command(car,'navigate',undefined,'fleet_api',Infinity,stops),{code:'command_result_unknown'});
  assert.deepEqual(sent,[{lat:1,lon:-1,order:1},{lat:2,lon:-2,order:2}]);
  assert.equal((await fleet.command(car,'navigate',undefined,'fleet_api',Infinity,stops.slice(0,1))).accepted_stops,1);
});
