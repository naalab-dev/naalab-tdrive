import { budgetStatus } from './usage.js';
import { notifyBudget } from './budget.js';
import { check, failure } from './common.js';

const minute = 60000;
function interval(value, fallback) {
  const minutes = Number(value ?? fallback);
  check(Number.isInteger(minutes) && minutes >= 60 && minutes <= 43200,'minutes_must_be_60_to_43200');
  return minutes;
}
export function defaults(store) {
  return store.getMeta('intervals') || {read_minutes:1440,sync_minutes:1440};
}
export function setDefaults(store, options) {
  const current = defaults(store);
  const updated = {
    read_minutes:interval(options['read-minutes'],current.read_minutes),
    sync_minutes:interval(options['sync-minutes'],current.sync_minutes)
  };
  const plan = store.getMeta('schedule');
  store.db.exec('BEGIN IMMEDIATE');
  try {
    store.setMeta('intervals',updated);
    if (plan) store.setMeta('schedule',{...plan,...updated});
    store.db.exec('COMMIT');
  } catch (error) { store.db.exec('ROLLBACK'); throw error; }
  return updated;
}
export function configure(store, agent, options) {
  check(store.getSecret('mobile_app') && store.getSecret('tokens'),'mobile_pairing_required');
  const previous = store.getMeta('schedule');
  const ids = options.vehicles?.split(',') ?? (options.vehicle ? [options.vehicle] : previous?.vehicles ?? [previous?.vehicle]);
  check(new Set(ids).size === ids.length,'duplicate_vehicle');
  for (const id of ids) agent.vehicle(id);
  const same = previous && JSON.stringify(previous.vehicles ?? [previous.vehicle]) === JSON.stringify(ids);
  const plan = {
    vehicle:ids[0], vehicles:ids, enabled:true, ...setDefaults(store,options),
    read_at:same ? previous.read_at : 0, sync_at:same ? previous.sync_at : 0,
    read_result:same ? previous.read_result : null, sync_result:same ? previous.sync_result : null
  };
  store.setMeta('schedule',plan);
  return plan;
}

export async function tick(store,agent,upload,syncUsage) {
  const plan = store.getMeta('schedule');
  if (!plan?.enabled) return {enabled:false};
  const now = store.now();
  const ids = plan.vehicles ?? [plan.vehicle];
  const active = () => store.getMeta('schedule')?.enabled;
  const summary = results => ids.length===1 ? results.get(ids[0]) : Object.fromEntries(results);
  if (budgetStatus(store).reads_paused) {
    plan.read_result='monthly_limit_paused';
    store.setMeta('schedule',plan);
  } else if (!plan.read_at || now >= plan.read_at + plan.read_minutes * minute) {
    plan.read_at = now;
    plan.read_result = 'started';
    store.setMeta('schedule',plan);
    try {
      const list = await agent.vehicles({refresh:true});
      const results = new Map();
      for (const id of ids) {
        if (!active()) return {enabled:false};
        if (budgetStatus(store).reads_paused) {
          results.set(id,'monthly_limit_paused');
          continue;
        }
        const car = list.vehicles.find(item=>item.id===id);
        if (!car || !['online','offline','asleep'].includes(car.connectivity)) {
          results.set(id,car ? 'offline' : 'access_removed');
          continue;
        }
        try {
          const result=await agent.snapshot({vehicle_id:id,refresh:true});
          const kind=result?.source==='tesla_cached'?'cached_':'';
          results.set(id,result?.fallback ? (result.fallback==='cache_unsupported'?'offline':result.fallback)
            : kind+(result?.queued===false?'unchanged':'saved'));
        } catch (error) { results.set(id,failure(error).error); }
      }
      plan.read_result = summary(results);
      if (ids.every(id=>!store.vehicle(id))) plan.enabled=false;
    } catch (error) { plan.read_result = failure(error).error; }
    if (!active()) return {enabled:false};
    store.setMeta('schedule',plan);
  }
  if (plan.enabled && (!plan.sync_at || now >= plan.sync_at + plan.sync_minutes * minute)) {
    let attempted=false, transferred=false;
    const results = new Map();
    for (const id of ids) {
      if (!active()) return {enabled:false};
      if (!store.vehicle(id)) {
        results.set(id,'access_removed');
        continue;
      }
      const latest = store.logs(id,1)[0]?.at;
      const stamp = 'uploaded:'+id;
      const sent = store.getMeta(stamp);
      const name = store.vehicle(id).name;
      if (!latest || (sent?.latest===latest && sent.name===name && sent.drained===false)) {
        results.set(id,'unchanged');
        continue;
      }
      if (!attempted) {
        attempted=true;
        plan.sync_at=now;
        plan.sync_result='started';
        store.setMeta('schedule',plan);
      }
      try {
        const receipt=await upload(id);
        if (receipt?.uploaded>0) transferred=true;
        store.setMeta(stamp,{latest,name,drained:receipt?.uploaded!==undefined});
        results.set(id,'uploaded');
      } catch (error) { results.set(id,failure(error).error); }
    }
    if (!active()) return {enabled:false};
    if (syncUsage && transferred) {
      try { plan.usage_result=await syncUsage(); }
      catch (error) { plan.usage_result=failure(error).error; }
    }
    if (!transferred) plan.usage_result='skipped';
    plan.sync_result = summary(results);
    store.setMeta('schedule',plan);
  }
  return {...plan,budget:await notifyBudget(store)};
}
