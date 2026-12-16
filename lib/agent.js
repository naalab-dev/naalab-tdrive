import {itinerary} from './navigation.js';
import {claimDue,windowMs} from './reservations.js';
import { budgetStatus } from './usage.js';
import { randomUUID } from 'node:crypto';
import { accessCommand,controlArgs } from './commands.js';
import { check, failure, digest, identifier, limitValue, safeState } from './common.js';
function publicRequest(row,details) {
  return { ...details, request_id: row.id, vehicle_id: row.vehicle_id, command: row.command, confirmation: row.fingerprint, status: row.status, expires_at: row.expires, result: row.result ? JSON.parse(row.result) : null };
}
export class Agent {
  constructor({ store, fleet, env = process.env }) { this.store = store; this.fleet = fleet; this.env = env; }
  status() { return { mode: this.store.demo ? 'demo' : 'live', node: process.versions.node, storage: 'sqlite', commands_enabled: this.store.demo || this.env.NVA_ENABLE_COMMANDS === '1', mcp_execution_exposed: this.env.NVA_EXPOSE_EXECUTE_TOOL === '1', background_collection: !!this.store.getMeta('schedule')?.enabled }; }
  async vehicles({ refresh = false } = {}) {
    if (refresh || !this.store.vehicles().length) await this.syncVehicles();
    return { selected_vehicle: this.store.getMeta('selected_vehicle'), vehicles: this.store.vehicles().map(v => ({ id: v.id, location_enabled:!!this.store.getMeta('location:'+v.id), pages_code:this.store.vehicleCode(v.id).slice(0,8), name: v.name, vin_tail: v.vin.slice(-6), connectivity: v.connectivity, collected_at: v.collected_at || null })), simulated: this.store.demo };
  }
  async syncVehicles() {
    const fresh = await this.fleet.vehicles();
    const selected = this.store.getMeta('selected_vehicle');
    if (selected && !fresh.some(v => v.id === selected)) this.store.setMeta('selected_vehicle',null);
    this.store.replaceVehicles(fresh.map(v => {
      const old = this.store.vehicle(v.id);
      return old?.vin === v.vin ? { ...v, state: old.state, collected_at: old.collected_at, observation:old.observation } : v;
    }));
  }
  select(id) {
    const car = this.vehicle(id);
    this.store.setMeta('selected_vehicle', car.id);
    return {selected_vehicle:car.id,name:car.name,vin_tail:car.vin.slice(-6),pages_code:this.store.vehicleCode(car.id).slice(0,8)};
  }
  vehicle(id) { identifier(id); const v = this.store.vehicle(id); check(v, 'vehicle_not_found', 'Run vehicles --refresh to synchronize your authorized vehicle list.'); return v; }
  async snapshot({ vehicle_id, refresh = false }) {
    const original=this.vehicle(vehicle_id);
    const local=(reason)=>({
      vehicle_id,state:original.state?safeState(original.state,false):null,collected_at:original.collected_at??null,
      observed_source:original.observation?.source??null,
      source:'last_collected_snapshot',simulated:this.store.demo,
      ...(original.observation?.times ? {field_times:original.observation.times} : {}),
      ...(reason ? {fallback:reason,changed:false,queued:false} : {})
    });
    if (!refresh) return local();
    const permission=this.store.getMeta('location:'+vehicle_id);
    let cached=['offline','asleep'].includes(original.connectivity),raw;
    if (!cached) {
      try { raw=await this.fleet.snapshot(original,!!permission); }
      catch (e) { if (e.code!=='vehicle_offline') throw e; cached=true; }
    }
    if (cached) {
      if (!this.fleet.cachedSnapshot) return local('cache_unsupported');
      try { raw=await this.fleet.cachedSnapshot(original); }
      catch (e) {
        if (['cache_missing','cache_unsupported'].includes(e.code)) return local(e.code);
        throw e;
      }
    }
    const store=this.store;
    store.db.exec('BEGIN IMMEDIATE');
    try {
      const car=this.vehicle(vehicle_id);
      check(car.vin===original.vin,'vehicle_changed');
      const now=store.now(), old=car.state??{}, prev=car.observation??{};
      const since=store.getMeta('location:'+vehicle_id);
      const gps=!cached && permission && permission===since;
      const input=safeState(cached?raw.state:raw,gps);
      const state=safeState(old),times={...prev.times};
      delete times.latitude;
      delete times.longitude;
      const accepted=[];
      for (const [k,v] of Object.entries(input)) {
        if (v==null) continue;
        const at=cached?raw.times[k]:now;
        const last=times[k]??(Object.hasOwn(old,k)?car.collected_at:0);
        if (!Number.isSafeInteger(at) || at<=0 || at>now+120000 || (cached && at<=last)) continue;
        state[k]=v;
        times[k]=at;
        accepted.push(k);
      }
      if (!accepted.length) {
        store.db.exec('COMMIT');
        return local(cached?'cache_stale_or_empty':'empty_vehicle_data');
      }
      // Compare only fields sent to Pages. The optional location tag survives
      // queue cleanup without keeping the coordinates in the VM cache.
      const fields=['battery_level','charging_state','charge_energy_added','odometer'];
      const normalized=(k,v)=>k==='odometer' && Number.isFinite(v)?Math.round(v*1.609344):v;
      const changed=accepted.filter(k=>fields.includes(k) && normalized(k,state[k])!==normalized(k,old[k]));
      const hasPoint=Number.isFinite(state.latitude) && Number.isFinite(state.longitude);
      const point=hasPoint?store.vehicleCode(JSON.stringify(['gps',vehicle_id,since,state.latitude,state.longitude])):undefined;
      const metadataChanged=(prev.name!==undefined && car.name!==prev.name) ||
        (prev.location!==undefined && prev.location!==!!since);
      const info=accepted.filter(k=>fields.includes(k));
      const queued=changed.length>0 || (hasPoint && point!==prev.point) || (metadataChanged && info.length>0);
      const source=cached?'tesla_cached':'tesla_live';
      const collected_at=Math.max(car.collected_at??0,...accepted.map(k=>times[k]));
      if (queued) {
        const at=cached?Math.max(...(changed.length?changed:info).map(k=>times[k])):now;
        // A partial cached response must not turn omitted or newer values
        // into measurements at the timestamp of an older block.
        const row=cached ? Object.fromEntries(info.filter(k=>times[k]<=at).map(k=>[k,state[k]])) : state;
        store.appendLog(vehicle_id,row,at);
      }
      const observation={times,source,point:since?(point??prev.point):undefined,
        name:queued?car.name:prev.name,location:queued?!!since:prev.location};
      const saved=safeState(state);
      store.putVehicle({...car,state:saved,collected_at,observation});
      store.db.exec('COMMIT');
      return {vehicle_id,state:saved,collected_at,field_times:times,source,queued,
        changed:queued || accepted.some(k=>!['latitude','longitude'].includes(k) && state[k]!==old[k]),simulated:store.demo};
    } catch (error) { store.db.exec('ROLLBACK'); throw error; }
  }
  logs({ vehicle_id, limit = 50 }) { this.vehicle(vehicle_id); return { vehicle_id, logs: this.store.logs(vehicle_id, limitValue(limit)), simulated: this.store.demo }; }
  allowed(id,command) {
    if (this.store.demo) return;
    const ids=this.env.NVA_CONTROL_VEHICLES;
    if (ids!==undefined || accessCommand(command) || ['navigate','set_temps','set_charge_limit'].includes(command))
      check(ids?.split(',').map(x=>x.trim()).includes(id),'vehicle_control_not_enabled');
  }
  async capability(id) {
    const car=this.vehicle(id);
    if (this.store.demo) return {vehicle_id:id,simulated:true};
    const status=await this.fleet.capability(car);
    const app=this.store.getSecret('mobile_app');
    if (status.pairing_required && app) status.pairing_url='https://tesla.com/_ak/'+new URL(app.redirect_uri).hostname;
    return status;
  }
  details(id) {
    const row=this.store.db.prepare('SELECT details FROM command_details WHERE id=?').get(id);
    if (!row) return null;
    return row.details.startsWith('sealed:') ? this.store.open('command:'+id,row.details.slice(7)) : JSON.parse(row.details);
  }
  history(id,limit=20) {
    this.vehicle(id);
    return {requests:this.store.db.prepare('SELECT * FROM requests WHERE vehicle_id=? ORDER BY rowid DESC LIMIT ?')
      .all(id,limitValue(limit)).map(row=>publicRequest(row,this.details(row.id)))};
  }
  request({ vehicle_id, command, value, stops, idempotency_key }) {
    const car=this.vehicle(vehicle_id);
    identifier(idempotency_key);
    controlArgs(command,value,stops);
    this.allowed(vehicle_id,command);
    const id=randomUUID(),expires=this.store.now()+300000;
    const details={...(stops?{stops:itinerary(stops)}:{}),name:car.name||'Vehicle',vin_tail:car.vin.slice(-6),
      ...(value!==undefined?{value,unit:command==='set_temps'?'°C':'%'}:{})};
    const fingerprint=digest(JSON.stringify([id,vehicle_id,car.vin,command,details,expires])).slice(0,24);
    this.store.db.exec('BEGIN IMMEDIATE');
    try {
      const inserted=this.store.db.prepare('INSERT OR IGNORE INTO requests VALUES (?,?,?,?,?,?,?,NULL)')
        .run(id,idempotency_key,vehicle_id,command,fingerprint,'pending',expires);
      if (inserted.changes) this.store.db.prepare('INSERT INTO command_details VALUES (?,?)').run(id,stops && !this.store.demo?'sealed:'+this.store.seal('command:'+id,details):JSON.stringify(details));
      const row=this.store.db.prepare('SELECT * FROM requests WHERE idem=?').get(idempotency_key);
      check(row && row.vehicle_id===vehicle_id && row.command===command && this.details(row.id)?.value===value && JSON.stringify(this.details(row.id)?.stops)===JSON.stringify(details.stops),'idempotency_conflict');
      this.store.db.exec('COMMIT');
      return this.getRequest({request_id:row.id});
    } catch (e) { this.store.db.exec('ROLLBACK'); throw e; }
  }
  getRequest({ request_id }) {
    identifier(request_id);
    const row=this.store.request(request_id);
    check(row,'request_not_found');
    return publicRequest(row,this.details(request_id));
  }
  cancel({ request_id }) {
    const row = this.getRequest({ request_id });
    check(row.status === 'pending', 'request_not_pending');
    this.store.db.prepare("UPDATE requests SET status='cancelled' WHERE id=? AND status='pending'").run(request_id);
    return this.getRequest({ request_id });
  }
  async runDue() {
    const results=[];
    for (let i=0;i<50;i++) {
      const slot=claimDue(this.store);
      if (!slot) break;
      const {plan,at,missed}=slot;
      let status='missed',request;
      if (!missed) {
        try {
          check(this.store.vehicleCode(this.vehicle(plan.vehicle_id).vin)===plan.vehicle_tag,'vehicle_changed');
          request=this.request({vehicle_id:plan.vehicle_id,command:plan.command,value:plan.value,idempotency_key:'scheduled-'+plan.id+'-'+at});
          const result=await this.#send(request,slot);
          status=result.status;
        } catch(error) {
          status=failure(error).error;
          if(request?.status==='pending') this.store.db.prepare("UPDATE requests SET status='cancelled' WHERE id=? AND status='pending'").run(request.request_id);
        }
      }
      // A crash or uncertain result leaves the plan paused until the owner reviews it.
      if (!missed) this.store.db.prepare(`UPDATE reservations SET last_result=?,status=CASE
        WHEN ? IN ('unknown','executing') THEN 'paused' WHEN next_at IS NULL THEN 'finished' ELSE 'active' END
        WHERE id=? AND status='paused' AND last_result='executing'`).run(status,status,plan.id);
      results.push({id:plan.id,at,command:plan.command,vehicle_id:plan.vehicle_id,status,request_id:request?.request_id});
    }
    return results;
  }
  async execute({ request_id, confirmation, user_confirmed }) {
    const request = this.getRequest({ request_id });
    if (request.status !== 'pending') return request;
    check(user_confirmed === true && confirmation === request.confirmation, 'confirmation_required', 'Ask the user to confirm the exact vehicle and command. Confirmation must match this request.');
    return this.#send(request);
  }
  async #send(request,slot) {
    if (request.status!=='pending') return request;
    const {request_id,confirmation}=request;
    const deadline=slot?Math.min(slot.at+windowMs,request.expires_at):request.expires_at;
    check(deadline>this.store.now(),'request_expired');
    this.allowed(request.vehicle_id,request.command);
    controlArgs(request.command,request.value,request.stops);
    this.fleet.commandReady();
    // Refresh Tesla's authorized vehicle list before execution. A stale local cache grants nothing.
    if (!this.store.demo) await this.syncVehicles();
    const vehicle = this.vehicle(request.vehicle_id);
    const details=this.details(request_id);
    check(details && digest(JSON.stringify([request_id,request.vehicle_id,vehicle.vin,request.command,details,request.expires_at])).slice(0,24)===confirmation,
      'request_binding_changed');
    check(deadline>this.store.now(),'request_expired');
    const method=this.store.demo ? undefined : await this.fleet.prepareCommand(vehicle,request.command);
    if (!this.store.demo) {
      const budget=budgetStatus(this.store);
      check(budget.overage_approved || budget.remaining_usd*1000>=(request.stops?.[0]?.lat!==undefined?request.stops.length:1),'monthly_limit_paused');
    }
    check(deadline>this.store.now(),'request_expired');
    if(slot) {
      const current=this.store.db.prepare('SELECT status FROM reservations WHERE id=?').get(slot.plan.id);
      check(current?.status==='paused' && slot.plan.vehicle_tag===this.store.vehicleCode(vehicle.vin),'reservation_cancelled');
    }
    const claimed = this.store.db.prepare("UPDATE requests SET status='executing' WHERE id=? AND status='pending' AND expires>? AND fingerprint=? AND vehicle_id=? AND command=? AND expires=?")
      .run(request_id,this.store.now(),confirmation,request.vehicle_id,request.command,request.expires_at).changes;
    if (!claimed) return this.getRequest({ request_id });
    let result, status;
    try { result = await this.fleet.command(vehicle,request.command,request.value,method,deadline,request.stops); status = 'completed'; }
    catch { result = { code: 'command_result_unknown', retry_allowed: false }; status = 'unknown'; }
    this.store.db.prepare('UPDATE requests SET status=?, result=? WHERE id=? AND status=\'executing\'').run(status, JSON.stringify(result), request_id);
    return this.getRequest({ request_id });
  }
}
