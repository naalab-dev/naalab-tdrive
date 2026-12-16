import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../lib/store.js';
import { Agent } from '../lib/agent.js';
import { configure, setDefaults, tick } from '../lib/schedule.js';
import { randomBytes } from 'node:crypto';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('independent hourly floors, sleeping vehicle, failed sync recovery and no duplicate reads', async t=>{
  const directory = mkdtempSync(join(tmpdir(),'schedule-'));
  let now = Date.now(), online = true, reads = 0, uploads = 0;
  const store = new Store({directory,key:randomBytes(32).toString('base64'),now:()=>now});
  t.after(()=>{store.close();rmSync(directory,{recursive:true,force:true});});
  store.setSecret('mobile_app',{});
  store.setSecret('tokens',{});
  const agent = new Agent({store,fleet:{
    vehicles:async()=>[{id:'car',vin:'fixture',connectivity:online?'online':'asleep'}],
    snapshot:async()=>{reads++;return {battery_level:75};}
  }});
  await agent.syncVehicles();
  const run = ()=>tick(store,agent,async()=>{if (++uploads===1) throw new Error('offline');});
  const defaults = configure(store,agent,{vehicle:'car'});
  assert.deepEqual([defaults.read_minutes,defaults.sync_minutes],[1440,1440]);
  configure(store,agent,{vehicle:'car','read-minutes':60,'sync-minutes':180});
  for (const field of ['read-minutes','sync-minutes']) {
    assert.throws(()=>configure(store,agent,{[field]:59}));
  }
  assert.equal(store.getMeta('schedule').sync_minutes,180);
  await run();
  await run();
  assert.deepEqual([reads,uploads],[1,1]);
  now+=3600000;
  await run();
  assert.deepEqual([reads,uploads],[2,1]);
  online=false;
  now+=7200000;
  const plan=await run();
  assert.equal(plan.read_result,'offline');
  assert.equal(plan.sync_result,'uploaded');
  assert.deepEqual([reads,uploads],[2,2]);
  now+=10800000;
  assert.equal((await run()).sync_result,'unchanged');
  setDefaults(store,{'sync-minutes':1440});
  assert.equal(store.getMeta('schedule').sync_minutes,1440);
  assert.equal(store.getMeta('schedule').read_minutes,60);
  store.setMeta('schedule',null);
  const restored=configure(store,agent,{vehicle:'car'});
  assert.deepEqual([restored.read_minutes,restored.sync_minutes],[60,1440]);
  assert.deepEqual([reads,uploads],[2,2]);
});

test('multi-car selection isolates GPS and schedule data and clears a revoked selection',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'multi-'));
  const store=new Store({directory,key:randomBytes(32).toString('base64')});
  t.after(()=>{store.close();rmSync(directory,{recursive:true,force:true});});
  store.setSecret('mobile_app',{});
  store.setSecret('tokens',{});
  let ids=['car1','car2'];
  const agent=new Agent({store,fleet:{
    vehicles:async()=>ids.map(id=>({id,vin:id,connectivity:'online',name:'Same name'})),
    snapshot:async()=>({drive_state:{latitude:37,longitude:127},charge_state:{charge_energy_added:20}})
  }});
  await agent.syncVehicles();
  const selected=agent.select('car1');
  assert.notEqual(selected.pages_code,store.vehicleCode('car2').slice(0,8));
  store.setMeta('location:car1',1);
  configure(store,agent,{vehicles:'car1,car2'});
  const uploaded=[];
  await tick(store,agent,async id=>uploaded.push(id));
  assert.deepEqual(uploaded,ids);
  assert.equal(store.logs('car1',1)[0].state.latitude,37);
  assert.equal(store.logs('car2',1)[0].state.latitude,undefined);
  ids=['car2'];
  await agent.syncVehicles();
  assert.equal(store.getMeta('selected_vehicle'),null);
});

test('sleeping vehicle syncs a changed Tesla cache only, preserving the original observation time',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'cache-tick-'));
  let now=Date.now(),level=41,at=now-120000,uploaded=0,usage=0;
  const store=new Store({directory,key:randomBytes(32).toString('base64'),now:()=>now});
  t.after(()=>{store.close();rmSync(directory,{recursive:true,force:true});});
  store.setSecret('mobile_app',{});store.setSecret('tokens',{});
  let connectivity='online';
  const agent=new Agent({store,fleet:{
    vehicles:async()=>[{id:'car',vin:'test',connectivity}],
    snapshot:async()=>({battery_level:level}),
    cachedSnapshot:async()=>({state:{battery_level:level},times:{battery_level:at}})
  }});
  await agent.syncVehicles();
  configure(store,agent,{vehicle:'car','read-minutes':60,'sync-minutes':60});
  const run=()=>tick(store,agent,async id=>{
    const rows=store.logs(id,100);
    assert.equal(rows.length,1);
    assert.equal(rows[0].at,connectivity==='online'?now:at);
    store.db.prepare('DELETE FROM logs WHERE vehicle_id=?').run(id);
    uploaded++;
    return {uploaded:1};
  },async()=>{usage++;return 'synced';});
  await run();
  now+=3600000;
  assert.equal((await run()).sync_result,'unchanged');
  connectivity='offline';now+=3600000;at=now-60000;
  assert.equal((await run()).read_result,'cached_unchanged');
  now+=3600000;at=now-60000;level=46;connectivity='asleep';
  assert.equal((await run()).read_result,'cached_saved');
  now+=3600000;
  assert.equal((await run()).sync_result,'unchanged');
  assert.deepEqual([uploaded,usage],[2,2]);
});
