import { monthKey } from './battery.js';

// Account-wide for this single-user installation. Retain only monthly totals.
export function countUsage(store, category) {
  if (!store || store.demo) return;
  const at=store.now(), month=monthKey(at);
  store.db.prepare(`INSERT INTO api_counts(month,category,total,started) VALUES(?,?,1,?)
    ON CONFLICT(month,category) DO UPDATE SET total=total+1`).run(month,category,at);
}
export function usageSnapshot(store) {
  const at=store.now(), month=monthKey(at);
  store.db.prepare('DELETE FROM api_counts WHERE month<?').run(month);
  const counts={list:0,data:0,command:0,server:0,unknown:0};
  let started=at;
  for (const row of store.db.prepare('SELECT * FROM api_counts WHERE month=?').all(month)) {
    if (Object.hasOwn(counts,row.category)) counts[row.category]=row.total;
    started=Math.min(started,row.started);
  }
  return {month,at,started,counts};
}

// Amounts are in thousandths of one USD, matching the Pages estimate.
export function budgetStatus(store, snapshot=usageSnapshot(store)) {
  const {counts,month}=snapshot;
  const spent=(counts.list+counts.data)*2+counts.command;
  const decision=store.getMeta('usage_decision');
  const approved=decision?.month===month && decision.allow===true;
  const blocked=spent+2>10000 && !approved;
  const stage=blocked?'limit':spent>=8000 && !approved?'warning':null;
  const id=stage && month+'-'+stage;
  const remaining=Math.max(0,10000-spent);
  const notice=id && store.getMeta('usage_delivered')!==id ? {
    id,month,stage,requires_decision:blocked,
    message:blocked
      ? `naalab-tdrive · ${month} 이 VM의 Tesla API 월 $10 할인 잔액 추정치는 $${(remaining/1000).toFixed(3)}입니다. 다음 조회부터 요금이 발생할 수 있어 자동 조회를 중지했습니다. 이번 달 말까지 추가 요금을 허용하고 자동 조회를 재개할까요? 승인하지 않으면 다음 달까지 중지합니다.`
      : `naalab-tdrive · ${month} 이 VM의 Tesla API 월 $10 할인 한도를 80% 이상 사용했습니다. 예상 잔액은 $${(remaining/1000).toFixed(3)}입니다. 한도 소진 시 자동 조회가 중지됩니다.`
  } : null;
  return {month,estimated_usd:spent/1000,remaining_usd:remaining/1000,percent:spent/100,
    reads_paused:blocked,overage_approved:approved,notification:notice};
}
