export function monthKey(at, offset = 0) {
  const kst = new Date(at + 9*3600000);
  return new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth()+offset, 1)).toISOString().slice(0,7);
}

export function monthlyCapacity(rows) {
  const sessions = [];
  let start, last;
  function finish() {
    if (start && last.battery-start.battery>=20 && last.energy>start.energy) {
      sessions.push({time:last.at,capacity:100*(last.energy-start.energy)/(last.battery-start.battery)});
    }
    start = null;
  }
  for (const row of rows) {
    if (!Number.isFinite(row.energy) || !Number.isFinite(row.battery) ||
        !['Charging','Complete','Stopped'].includes(row.charging)) {
      finish();
      continue;
    }
    if (start && (row.at-last.at>3*3600000 || row.energy<last.energy || row.battery<last.battery || row.km!==last.km)) finish();
    if (!start && row.charging==='Charging') start=row;
    last=row;
    if (row.charging!=='Charging') finish();
  }
  finish();
  const groups = new Map();
  for (const session of sessions) {
    const key = monthKey(session.time);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(session.capacity);
  }
  return Array.from(groups, ([month,values])=>{
    values.sort((a,b)=>a-b);
    const middle = Math.floor(values.length/2);
    const median = (values[middle] + values[Math.floor((values.length-1)/2)])/2;
    return {month,median,count:values.length};
  }).slice(-12);
}
