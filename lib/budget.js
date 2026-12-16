import { check } from './common.js';
import { budgetStatus } from './usage.js';
import { execFile } from 'node:child_process';
import { isAbsolute } from 'node:path';

export function changeBudget(store,action,value,confirmed=false) {
  store.db.exec('BEGIN IMMEDIATE');
  try {
    const current=budgetStatus(store);
    if (action==='ack') {
      check(current.notification && current.notification.id===value,'notification_not_pending');
      store.setMeta('usage_delivered',value);
    } else {
      check(['allow','pause'].includes(action),'invalid_budget_action');
      check(value===current.month,'current_month_required');
      check(current.reads_paused || current.overage_approved,'limit_not_reached');
      if (action==='allow') check(confirmed===true,'explicit_overage_confirmation_required');
      store.setMeta('usage_decision',{month:value,allow:action==='allow'});
      store.setMeta('usage_delivered',value+'-limit');
    }
    const result=budgetStatus(store);
    store.db.exec('COMMIT');
    return result;
  } catch (error) {store.db.exec('ROLLBACK');throw error;}
}

// Optional host transport. Only an explicit delivery receipt clears the notice.
export async function notifyBudget(store,program=process.env.NVA_MUSE_NOTIFY) {
  const status=budgetStatus(store);
  const notice=status.notification;
  if (!notice || !program) return status;
  if (!isAbsolute(program)) return {...status,delivery:'adapter_unavailable'};
  const delivered=await new Promise(resolve=>{
    const child=execFile(program,[],{env:{HOME:process.env.HOME,PATH:process.env.PATH},
      timeout:10000,maxBuffer:4096},(err,stdout)=>{
      try { resolve(!err && JSON.parse(stdout).delivered===notice.id); }
      catch { resolve(false); }
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(JSON.stringify(notice)+'\n');
  });
  if (!delivered) return {...status,delivery:'pending'};
  if (budgetStatus(store).notification?.id===notice.id) changeBudget(store,'ack',notice.id);
  return {...budgetStatus(store),delivery:'delivered'};
}
