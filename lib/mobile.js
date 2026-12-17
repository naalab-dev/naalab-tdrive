import {cleanSpecs} from './specs.js';
import { usageSnapshot, budgetStatus } from './usage.js';
import { createDecipheriv, generateKeyPairSync, privateDecrypt, randomBytes, randomUUID, sign } from 'node:crypto';
import { check, digest, fsdVersion } from './common.js';
import { bases } from './auth.js';

async function send(site, path, body) {
  const response = await fetch(site + path, {method:'POST', headers:{'Content-Type':'application/json'},
    redirect:'error', signal:AbortSignal.timeout(15000), body:JSON.stringify(body)});
  check(response.ok, response.status === 410 ? 'mobile_not_ready_or_expired' : 'mobile_http_' + response.status);
  return response;
}

export async function startMobile(store, domain, signingKey, commands, location = false) {
  check(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev$/.test(domain ?? ''), 'invalid_pages_domain');
  const site = 'https://' + domain;
  const id = randomBytes(32).toString('hex');
  const secret = randomBytes(32).toString('hex');
  const expires = Date.now()+600000;
  const {privateKey,publicKey} = generateKeyPairSync('rsa',{modulusLength:2048});
  const receiver = publicKey.export({type:'spki',format:'der'}).toString('base64');
  const message = JSON.stringify({site,id,receiver,pickup:digest(secret),expires,commands,location});
  const signature = sign('sha256',Buffer.from(message),{key:signingKey,dsaEncoding:'ieee-p1363'}).toString('base64');
  await send(site,'/pair',{message,signature});
  store.setSecret('mobile_pending',{id,site,secret,expires:expires+300000,
    privateKey:privateKey.export({type:'pkcs8',format:'pem'})});
  return {setup_url:site+'/setup?id='+id, expires, commands};
}

export async function receiveMobile(store, auth) {
  check(store.lock('oauth'),'auth_busy');
  try {
    const pending = store.getSecret('mobile_pending');
    check(pending && pending.expires > Date.now(),'mobile_expired');
    const {site,id,secret,privateKey} = pending;
    const response = await send(site,'/receive',{id,secret});
    const {wrapped,iv,cipher} = await response.json();
    const key = privateDecrypt({key:privateKey,oaepHash:'sha256'},Buffer.from(wrapped,'base64'));
    const data = Buffer.from(cipher,'base64');
    const decrypt = createDecipheriv('aes-256-gcm',key,Buffer.from(iv,'base64'));
    decrypt.setAAD(Buffer.from(id));
    decrypt.setAuthTag(data.subarray(-16));
    const payload = JSON.parse(Buffer.concat([decrypt.update(data.subarray(0,-16)),decrypt.final()]).toString());
    const {client_id,region,access_token,refresh_token,expires_at} = payload;
    check([client_id,access_token,refresh_token].every(x=>typeof x==='string' && x.length>0)
      && Object.hasOwn(bases,region) && Number.isFinite(expires_at) && expires_at>Date.now(),'invalid_mobile_credentials');
    store.db.exec('BEGIN IMMEDIATE');
    try {
      check(store.getSecret('mobile_pending')?.id===id,'mobile_replaced');
      store.setMeta('schedule',null);
      store.setMeta('usage_decision',null);
      store.setMeta('usage_delivered',null);
      store.setMeta('selected_vehicle',null);
      store.db.exec("DELETE FROM meta WHERE key LIKE 'uploaded:%'");
      store.setSecret('mobile_app',{client_id,redirect_uri:site+'/callback',audience:bases[region]});
      store.setSecret('tokens',{access_token,refresh_token,expires_at,binding:auth.binding()});
      store.deleteSecret('mobile_pending');
      store.deleteSecret('oauth_pending');
      store.db.prepare("UPDATE requests SET status='cancelled' WHERE status='pending'").run();
      store.db.exec('COMMIT');
    } catch (error) { store.db.exec('ROLLBACK'); throw error; }
    return {connected:true,region,expires_at};
  } finally { store.unlock('oauth'); }
}

export async function uploadHistory(store, vehicle, signingKey) {
  const app = store.getSecret('mobile_app');
  check(app,'mobile_pairing_required');
  const site = new URL(app.redirect_uri).origin;
  const since = store.getMeta('location:'+vehicle);
  const project = ({at,state}) => ({
    at,
    ...(Number.isFinite(state.charge_energy_added) && state.charge_energy_added>=0 ? {energy:state.charge_energy_added} : {}),
    ...(since && at>=since && Number.isFinite(state.latitude) && Number.isFinite(state.longitude)
      ? {lat:state.latitude,lon:state.longitude} : {}),
    firmware:state.firmware,fsd:fsdVersion(state),
    battery: Number.isFinite(state.battery_level) ? state.battery_level : null,
    charging: ['Charging','Complete','Stopped','Disconnected','Starting','NoPower'].includes(state.charging_state) ? state.charging_state : null,
    km: Number.isFinite(state.odometer) ? Math.round(state.odometer*1.609344) : null
  });
  const car=store.vehicleCode(vehicle);
  const specs=store.vehicle(vehicle)?.specs;
  const name=store.vehicle(vehicle)?.name?.trim().slice(0,100) || '';
  let uploaded=0, expired=0, statistics;
  const end=store.db.prepare('SELECT MAX(id) AS last FROM logs WHERE vehicle_id=?').get(vehicle).last ?? 0;
  const remove=store.db.prepare('DELETE FROM logs WHERE vehicle_id=? AND id=? AND at=? AND value=?');
  for (;;) {
    const batch=store.db.prepare('SELECT id,at,value FROM logs WHERE vehicle_id=? AND id<=? ORDER BY id LIMIT 500').all(vehicle,end);
    if (!batch.length) break;
    const rows=batch.map(({id,at,value})=>({
      ...project({at,state:JSON.parse(value)}), k:digest(JSON.stringify([car,id,at,value]))
    }));
    const message=JSON.stringify({site,kind:'append-v1',car,name,...(specs && {specs:{at:specs.at,values:cleanSpecs(specs.values)}}),at:Date.now(),location:!!since,rows});
    const signature=sign('sha256',Buffer.from(message),{key:signingKey,dsaEncoding:'ieee-p1363'}).toString('base64');
    const response=await send(site,'/history',{message,signature});
    const ack=await response.json();
    check((!specs || ack.specs_saved===true) && ack.ack===digest(message) && [ack.stored,ack.expired].every(x=>Number.isSafeInteger(x)&&x>=0)
      && ack.stored+ack.expired===rows.length,'history_ack_missing');
    store.db.exec('BEGIN IMMEDIATE');
    try {
      for (const {id,at,value} of batch) remove.run(vehicle,id,at,value);
      const current=store.vehicle(vehicle);
      if (current?.state && !store.logs(vehicle,1).length) {
        delete current.state.latitude;
        delete current.state.longitude;
        store.putVehicle(current);
      }
      store.db.exec('COMMIT');
    } catch (err) {store.db.exec('ROLLBACK');throw err;}
    statistics=ack.statistics;
    uploaded+=ack.stored;
    expired+=ack.expired;
    if (batch.length<500) break;
  }
  // Preferences never gate D1 acknowledgements or trigger an empty history upload.
  const result={uploaded,expired,dashboard:site+'/dashboard'};
  if(statistics!==undefined) {
    const key='statistics:'+car;
    if(statistics===null) store.deleteSecret(key);
    else if(statistics==='pending' || digest(store.getSecret(key) || '')!==statistics) {
      try { await syncStatistics(store,vehicle,signingKey); }
      catch { result.statistics='sync_pending'; }
    }
  }
  return result;
}

export async function uploadUsage(store, signingKey) {
  const app=store.getSecret('mobile_app');
  check(app,'mobile_pairing_required');
  const site=new URL(app.redirect_uri).origin;
  const snapshot=usageSnapshot(store);
  const {reads_paused,overage_approved}=budgetStatus(store,snapshot);
  const message=JSON.stringify({site,kind:'usage-v1',...snapshot,reads_paused,overage_approved});
  const signature=sign('sha256',Buffer.from(message),{key:signingKey,dsaEncoding:'ieee-p1363'}).toString('base64');
  const response=await send(site,'/usage',{message,signature});
  check((await response.json()).ack===digest(message),'usage_ack_missing');
  return 'synced';
}

export async function historySummary(store,vehicle,signingKey,from,to) {
  check(store.vehicle(vehicle),'vehicle_not_found');
  const app=store.getSecret('mobile_app');
  check(app && store.getSecret('tokens'),'mobile_pairing_required');
  const site=new URL(app.redirect_uri).origin;
  const day=86400000, at=Date.now();
  const today=new Date(at+32400000).toISOString().slice(0,10);
  from??=today.slice(0,7)+'-01';
  to??=today;
  const midnight=date=>{
    const time=Date.parse(date+'T00:00:00+09:00');
    check(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(time) &&
      new Date(time+32400000).toISOString().slice(0,10)===date,'invalid_report_date');
    return time;
  };
  const start=midnight(from), end=midnight(to)+day;
  check(start>=0 && end>start && end-start<=366*day,'invalid_report_range');
  const nonce=randomBytes(32).toString('hex');
  const message=JSON.stringify({site,kind:'summary-v1',car:store.vehicleCode(vehicle),nonce,at,start,end});
  const signature=sign('sha256',Buffer.from(message),{key:signingKey,dsaEncoding:'ieee-p1363'}).toString('base64');
  const result=await (await send(site,'/summary',{message,signature})).json();
  check(result.nonce===nonce && result.summary,'invalid_report');
  const summary={};
  for (const field of ['samples','first_at','last_at','min_battery','max_battery','first_battery','last_battery','charging_observations','odometer_delta_km']) {
    const value=result.summary[field];
    check(value===null || Number.isFinite(value),'invalid_report_field');
    summary[field]=value;
  }
  return {source:'D1',from,to,timezone:'Asia/Seoul',...summary};
}

// Only initialize missing values. Owners retain the authenticated dashboard edit path.
export async function originalCapacity(store,vehicle,signingKey,kwh) {
  check(store.vehicle(vehicle),'vehicle_not_found');
  const app=store.getSecret('mobile_app');
  check(app && store.getSecret('tokens'),'mobile_pairing_required');
  if(kwh!==undefined) check(Number.isFinite(kwh) && kwh>=1 && kwh<=1000 && Number(kwh.toFixed(2))===kwh,'invalid_usable_kwh');
  const site=new URL(app.redirect_uri).origin,nonce=randomBytes(32).toString('hex');
  const message=JSON.stringify({site,kind:'capacity-v1',car:store.vehicleCode(vehicle),nonce,at:Date.now(),kwh});
  const signature=sign('sha256',Buffer.from(message),{key:signingKey,dsaEncoding:'ieee-p1363'}).toString('base64');
  const result=await (await send(site,'/capacity',{message,signature})).json();
  check(result.nonce===nonce && typeof result.created==='boolean' &&
    (result.kwh===null || (Number.isFinite(result.kwh) && result.kwh>=1 && result.kwh<=1000)) &&
    (kwh===undefined || result.kwh!==null) && (!result.created || result.kwh===kwh),'invalid_capacity_receipt');
  const specs=cleanSpecs(result.specs);
  const {year,model,trim,market}=specs;
  const lookup=result.kwh===null && year && model && trim && market
    ? {year,model,trim,market} : null;
  return {vehicle_id:vehicle,source:'D1',original_usable_kwh:result.kwh,created:result.created,
    ...(kwh===undefined && result.specs && {specs,capacity_lookup:lookup})};
}

// D1 owns the choice. A fresh candidate is discarded unless an opted-in row needs its first ID.
export async function syncStatistics(store,vehicle,signingKey) {
  check(store.vehicle(vehicle),'vehicle_not_found');
  const app=store.getSecret('mobile_app');
  check(app && store.getSecret('tokens'),'mobile_pairing_required');
  const site=new URL(app.redirect_uri).origin,nonce=randomBytes(32).toString('hex');
  const car=store.vehicleCode(vehicle),key='statistics:'+car;
  const message=JSON.stringify({site,kind:'statistics-v1',car,nonce,at:Date.now(),candidate:randomUUID()});
  const signature=sign('sha256',Buffer.from(message),{key:signingKey,dsaEncoding:'ieee-p1363'}).toString('base64');
  const reply=await (await send(site,'/statistics',{message,signature})).json();
  check(reply.nonce===nonce && reply.car===car && (reply.uuid===null || (typeof reply.uuid==='string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(reply.uuid))),'invalid_statistics_receipt');
  if(reply.uuid===null) store.deleteSecret(key);
  else store.setSecret(key,reply.uuid);
  return {participating:reply.uuid!==null,external_sharing:reply.external===true};
}
