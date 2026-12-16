import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Store} from '../lib/store.js';
import {Fleet} from '../lib/fleet.js';
import {countUsage,usageSnapshot} from '../lib/usage.js';
import {tick} from '../lib/schedule.js';

function setup(t) {
  const root=mkdtempSync(join(tmpdir(),'nva-usage-'));
  const store=new Store({directory:root,now:()=>Date.parse('2026-01-31T14:59:59Z')});
  t.after(()=>{store.close();rmSync(root,{recursive:true,force:true});});
  return store;
}
test('live request accounting includes 4xx, separates network failures and 5xx, rolls over at KST midnight',async t=>{
  const store=setup(t);
  const auth={store,accessToken:async()=> 'fixture',config:()=>({audience:'https://fixture.invalid'})};
  let status=200;
  const fleet=new Fleet({auth,fetchImpl:async()=>{
    if (!status) throw new Error();
    return Response.json({response:[]},{status});
  }});
  await fleet.vehicles();
  const car={vin:'5YJ3E1EA7KF000001'};
  for (status of [400,429,500,0]) await assert.rejects(fleet.snapshot(car));
  countUsage(store,'command');
  assert.deepEqual(usageSnapshot(store).counts,{list:1,data:2,server:1,unknown:1,command:1});
  store.now=()=>Date.parse('2026-01-31T15:00:00Z');
  assert.equal(usageSnapshot(store).month,'2026-02');
  assert.deepEqual(usageSnapshot(store).counts,{list:0,data:0,server:0,unknown:0,command:0});
});
test('no history or usage sync without a fresh sample',async t=>{
  const store=setup(t);
  store.putVehicle({id:'car',name:'test'});
  store.setMeta('schedule',{enabled:true,vehicles:['car'],read_at:store.now(),read_minutes:1440,sync_minutes:60});
  let sent=0;
  const run=()=>tick(store,{},()=>assert.fail('unexpected upload'),async()=>{sent++;return 'synced';});
  assert.equal((await run()).usage_result,'skipped');
  await run();
  assert.equal(sent,0);
});

import {budgetStatus} from '../lib/usage.js';
import {changeBudget,notifyBudget} from '../lib/budget.js';
import {writeFileSync} from 'node:fs';
import {preferredLanguage} from '../scripts/localize.mjs';

function seed(store,total) {
  store.db.prepare("INSERT OR REPLACE INTO api_counts VALUES ('2026-01','data',?,?)").run(total,store.now());
}
test('80% warning waits for a real receipt, deduplicates and cannot enable paid use',async t=>{
  const store=setup(t);
  seed(store,3999);
  assert.equal(budgetStatus(store).notification,null);
  countUsage(store,'data');
  assert.equal(budgetStatus(store).notification.stage,'warning');
  assert.throws(()=>changeBudget(store,'allow','2026-01',true),/limit_not_reached/);
  const adapter=join(store.directory,'notify');
  writeFileSync(adapter,'#!/bin/sh\necho "{}"\n',{mode:0o700});
  assert.equal((await notifyBudget(store,adapter)).delivery,'pending');
  writeFileSync(adapter,`#!/usr/bin/env node
const body=require('node:fs').readFileSync(0,'utf8');
console.log(JSON.stringify({delivered:JSON.parse(body).id}));
`);
  assert.equal((await notifyBudget(store,adapter)).delivery,'delivered');
  assert.equal(budgetStatus(store).notification,null);
  seed(store,5000);
  const notice=budgetStatus(store).notification;
  assert.equal(notice.requires_decision,true);
  assert.throws(()=>changeBudget(store,'ack','2026-01-warning'));
  assert.equal(changeBudget(store,'ack',notice.id).reads_paused,true);
  assert.equal(budgetStatus(store).notification,null);
});
test('limit reached between cars halts reads, continues sync, requires monthly opt-in and resets at midnight',async t=>{
  const store=setup(t);
  const vehicles=['one','two'].map(id=>({id,connectivity:'online'}));
  vehicles.forEach(car=>store.putVehicle(car));
  store.setMeta('schedule',{enabled:true,vehicles:['one','two'],read_minutes:60,sync_minutes:60});
  seed(store,4998);
  let calls=[],syncs=0;
  const agent={vehicles:async()=>{calls.push('list');countUsage(store,'list');return {vehicles};},
    snapshot:async({vehicle_id})=>{calls.push(vehicle_id);countUsage(store,'data');store.appendLog(vehicle_id,{battery_level:90});}};
  const run=()=>tick(store,agent,async id=>{
    store.db.prepare('DELETE FROM logs WHERE vehicle_id=?').run(id);
    return {uploaded:1};
  },async()=>{syncs++;return 'synced';});
  const first=await run();
  assert.deepEqual(calls,['list','one']);
  assert.equal(first.read_result.two,'monthly_limit_paused');
  assert.equal(first.budget.reads_paused,true);
  assert.equal(first.budget.percent,100);
  assert.throws(()=>changeBudget(store,'allow','2026-01',false));
  assert.throws(()=>changeBudget(store,'allow','2025-12',true));
  store.setMeta('schedule',{...store.getMeta('schedule'),sync_at:0,read_at:0});
  assert.equal((await run()).read_result,'monthly_limit_paused');
  assert.equal(syncs,1);
  assert.equal(calls.length,2);
  assert.equal(changeBudget(store,'allow','2026-01',true).reads_paused,false);
  await run();
  assert.equal(calls.length,5);
  assert.equal(changeBudget(store,'pause','2026-01').reads_paused,true);
  changeBudget(store,'allow','2026-01',true);
  store.now=()=>Date.parse('2026-01-31T16:00:00Z');
  const next=await run();
  assert.equal(next.budget.overage_approved,false);
  assert.equal(next.budget.reads_paused,false);
  assert.equal(calls.length,8);
  assert.equal(next.budget.estimated_usd,0.006);
});
test('a read cannot spend the last half-request without permission',async t=>{
  const store=setup(t);
  seed(store,4999);countUsage(store,'command');
  const fleet=new Fleet({auth:{store,accessToken:async()=> 'fixture'},fetchImpl:async()=>assert.fail()});
  await assert.rejects(fleet.vehicles(),/before paid use/);
  assert.equal(budgetStatus(store).remaining_usd,0.001);
});
test('language selection honors priorities and fallback',()=>{
  assert.equal(preferredLanguage('fr-FR, en-US;q=0.6, ko-KR;q=0.9'),'ko');
  assert.equal(preferredLanguage('ko;q=0, en-GB'),'en');
  assert.equal(preferredLanguage('ja-JP'),'en');
  assert.equal(preferredLanguage(null),'en');
});

test('offline and failed reads skip sync, successful queued readings sync once at the independent deadline',async t=>{
  const store=setup(t);
  let now=store.now(),online=false,success=false,uploads=0,totals=0;
  store.now=()=>now;
  store.putVehicle({id:'car'});
  store.setMeta('schedule',{enabled:true,vehicles:['car'],read_minutes:60,sync_minutes:180});
  const agent={vehicles:async()=>({vehicles:[{id:'car',connectivity:online?'online':'asleep'}]}),
    snapshot:async()=>{if (!success) throw new Error();store.appendLog('car',{battery_level:84});}};
  const run=()=>tick(store,agent,async()=>{
    uploads++;store.db.exec('DELETE FROM logs');return {uploaded:1};
  },async()=>{totals++;return 'synced';});
  await run();
  online=true;now+=3600000;
  await run();
  assert.deepEqual([uploads,totals],[0,0]);
  success=true;now+=3600000;
  await run();
  assert.deepEqual([uploads,totals],[1,1]);
  now+=3600000;
  await run();
  assert.deepEqual([uploads,totals],[1,1]);
  now+=7200000;online=false;
  await run();
  assert.deepEqual([uploads,totals],[2,2]);
});
