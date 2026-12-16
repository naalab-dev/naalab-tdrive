import {randomUUID} from 'node:crypto';
import {check,digest,identifier} from './common.js';
import {controlArgs} from './commands.js';

const allowed=new Set(['auto_conditioning_start','auto_conditioning_stop','set_temps','charge_start','charge_stop','set_charge_limit']);
const day=86400000, zone=9*3600000;
export const windowMs=300000;
function next(plan,now) {
  if (plan.at) return plan.at>now?plan.at:null;
  const start=Math.floor((now+zone)/day)*day-zone;
  for(let i=0;i<=7;i++){
    const at=start+i*day+plan.minute*60000;
    if(at>now && plan.days.includes(new Date(at+zone).getUTCDay()||7)) return at;
  }
  return null;
}
function fingerprint(store,plan) {
  return store.vehicleCode('schedule:'+JSON.stringify(plan));
}
function unpack(store,row) {
  check(row,'reservation_not_found');
  const plan=JSON.parse(row.plan);
  check(plan.id===row.id && allowed.has(plan.command) && fingerprint(store,plan)===row.fingerprint,'invalid_reservation');
  controlArgs(plan.command,plan.value);
  return plan;
}
function view(store,row) {
  const {vehicle_tag,...plan}=unpack(store,row);
  return {...plan,timezone:'Asia/Seoul',confirmation:row.fingerprint,status:row.status,
    next_at:row.next_at,last_result:row.last_result};
}
export function listPlans(store) {
  return store.db.prepare("SELECT * FROM reservations WHERE status IN ('pending','active','paused') ORDER BY rowid").all().map(r=>view(store,r));
}
export function proposePlan(agent,opts) {
  const {store}=agent,car=agent.vehicle(opts.vehicle),command=opts.command;
  identifier(opts.key);
  check(allowed.has(command),'command_not_schedulable');
  agent.allowed(car.id,command);
  const value=opts.value===undefined?undefined:Number(opts.value);
  controlArgs(command,value);
  const spec={vehicle_id:car.id,vehicle_tag:store.vehicleCode(car.vin),command,value};
  if (opts.at!==undefined) {
    check(opts.time===undefined && opts.days===undefined && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(opts.at),'expected_kst_datetime');
    spec.at=Date.parse(opts.at+':00+09:00');
    check(Number.isFinite(spec.at) && new Date(spec.at+zone).toISOString().slice(0,16)===opts.at,'invalid_date');
    spec.local_time=opts.at;
  } else {
    check(/^([01]\d|2[0-3]):[0-5]\d$/.test(opts.time) && /^[1-7](,[1-7]){0,6}$/.test(opts.days),'expected_time_and_weekdays');
    spec.local_time=opts.time;
    spec.minute=Number(opts.time.slice(0,2))*60+Number(opts.time.slice(3));
    spec.days=[...new Set(opts.days.split(',').map(Number))].sort();
  }
  const now=store.now();
  const plan={...spec,name:car.name,vin_tail:car.vin.slice(-6),id:randomUUID(),approval_expires:now+windowMs};
  const config=digest(JSON.stringify(spec));
  const row=store.db.prepare('SELECT * FROM reservations WHERE idem=?').get(opts.key);
  if(row){check(row.config===config,'idempotency_conflict');return view(store,row);}
  check(next(plan,now),'reservation_in_past');
  store.db.prepare("INSERT INTO reservations (id,idem,config,plan,fingerprint,status) VALUES (?,?,?,?,?,'pending')")
    .run(plan.id,opts.key,config,JSON.stringify(plan),fingerprint(store,plan));
  return view(store,store.db.prepare('SELECT * FROM reservations WHERE id=?').get(plan.id));
}
export function changePlan(agent,op,id,opts={}) {
  const store=agent.store;
  const get=()=>store.db.prepare('SELECT * FROM reservations WHERE id=?').get(identifier(id));
  const row=get(),plan=unpack(store,row);
  if(op==='cancel'){
    store.db.prepare("UPDATE reservations SET status='cancelled',next_at=NULL WHERE id=? AND status IN ('active','pending','paused')").run(id);
  } else {
    check(op==='approve' && row.status==='pending' && opts['user-confirmed']===true && opts.confirm===row.fingerprint,'confirmation_required');
    check(store.now()<plan.approval_expires,'request_expired');
    check(store.vehicleCode(agent.vehicle(plan.vehicle_id).vin)===plan.vehicle_tag,'vehicle_changed');
    agent.allowed(plan.vehicle_id,plan.command);
    agent.fleet.commandReady();
    const at=next(plan,store.now());
    check(at,'reservation_in_past');
    check(store.db.prepare("UPDATE reservations SET status='active',next_at=? WHERE id=? AND status='pending'").run(at,id).changes,'reservation_changed');
  }
  return view(store,get());
}
export function claimDue(store) {
  const now=store.now();
  const row=store.db.prepare("SELECT * FROM reservations WHERE status='active' AND next_at<=? ORDER BY next_at LIMIT 1").get(now);
  if(!row) return null;
  const plan=unpack(store,row),at=row.next_at;
  check(next(plan,at-1)===at,'invalid_schedule_time');
  const future=next(plan,now);
  const missed=now>=at+windowMs;
  const claimed=store.db.prepare("UPDATE reservations SET next_at=?,status=?,last_result=? WHERE id=? AND status='active' AND next_at=?")
    .run(future,missed?(future?'active':'finished'):'paused',missed?'missed':'executing',row.id,at);
  return claimed.changes?{plan,at,missed}:null;
}
export function cancelPlans(store) {
  store.db.exec("UPDATE reservations SET status='cancelled',next_at=NULL WHERE status IN ('active','pending','paused')");
}
