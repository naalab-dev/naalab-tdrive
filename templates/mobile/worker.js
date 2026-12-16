const verifier = 'INSTALL_PUBLIC_KEY';
const vehicleKey = 'INSTALL_VEHICLE_KEY';
const encoder = new TextEncoder();
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const base64 = buffer => btoa(String.fromCharCode(...new Uint8Array(buffer)));
const hex = buffer => Array.from(new Uint8Array(buffer), n => n.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const hash = async text => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
const headers = {
  'Cache-Control':'no-store', 'Referrer-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://auth.tesla.com",
  'X-Content-Type-Options':'nosniff'
};
function page(title, body, status = 200, extra = {}) {
  const screen = 'INSTALL_SCREEN';
  return new Response(screen.replace('{{TITLE}}',title).replace('{{BODY}}',()=>body), {
    status, headers:{...headers, 'Content-Type':'text/html; charset=utf-8','Content-Language':'ko','Vary':'Accept-Language', ...extra}
  });
}
function deny(status = 403) { return new Response('Request rejected', {status, headers}); }
const ticketPattern = /^[a-f0-9]{64}$/;
const cookieName = '__Host-nva';
function cookie(value, seconds) {
  return `${cookieName}=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;
}
const chargingNames = {Charging:'충전 중',Complete:'충전 완료',Stopped:'충전 중단',Disconnected:'분리됨',Starting:'준비 중',NoPower:'전원 없음'};
function displayTime(at) {
  const date = new Date(at+9*3600000);
  return date.toISOString().slice(5,16).replace('T',' ').replace('-','/');
}
function batteryTrend(months,capacity,updated) {
  if (!capacity) return '<h2>월별 배터리 컨디션</h2><p>출고 시 사용 가능 용량을 등록하세요.</p>';
  const series = Array.from({length:12},(_,index)=>{
    const month = monthKey(updated,index-11);
    const data = months.find(item=>item.month===month);
    const percent = data ? Math.round(100*data.median/capacity) : null;
    return {month,percent,count:data?.count};
  }).filter(item=>item.percent!==null);
  const latest = series.at(-1);
  if (!latest) return '<h2>월별 배터리 컨디션</h2><p>비교할 충전 기록이 부족합니다.</p>';
  const values = series.map(item=>item.percent);
  const bottom = Math.max(0, Math.floor((Math.min(...values)-1)/5)*5);
  const step = Math.max(2,Math.ceil((Math.max(...values)-bottom+1)/4));
  const x = index => series.length===1 ? 189 : 44+index*286/(series.length-1);
  const y = value => 152-(value-bottom)*32/step;
  const grid = Array.from({length:5},(_,index)=>{
    const tick = bottom+step*index;
    return `<line x1="40" x2="338" y1="${y(tick)}" y2="${y(tick)}" stroke="#cbded9"/>
      <text x="34" y="${y(tick)+4}" text-anchor="end">${tick}%</text>`;
  }).join('');
  const segments = series.map(({percent},index)=>{
    const previous = series[index-1];
    if (!previous) return '';
    return `<line class="trend" x1="${x(index-1)}" y1="${y(previous.percent)}" x2="${x(index)}" y2="${y(percent)}" stroke="#098472" stroke-width="2.5"/>`;
  }).join('');
  const points = series.map(({month,percent,count},index)=>{
    const pos = x(index);
    const label = `<text x="${pos}" y="173">${month.slice(-2)}</text>`;
    const selected = latest.month===month;
    return label+`<g><title>${month} · ${percent}% · ${count}구간</title>
      <circle cx="${pos}" cy="${y(percent)}" r="${selected?4.8:3.5}" stroke="#086858" stroke-width="2" fill="${selected?'#086858':'white'}"/>
      <text x="${pos}" y="${y(percent)-10}" fill="#07594c" font-weight="600">${percent}</text></g>`;
  }).join('');
  const description = series.map(item=>item.month+' '+item.percent+'%').join(', ');
  return `<div class="health"><h2>월별 배터리 컨디션 <small>추정</small></h2>
    <strong>${latest.percent}%</strong>
    <span>${latest.month} · 출고 시 ${capacity} kWh 대비 · 충전 ${latest.count}구간</span>
    <svg class="months" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 350 184" role="img" aria-label="${description}">
      <g font-family="Arial,sans-serif" font-size="12" fill="#456460" text-anchor="middle">${grid}${segments}${points}</g>
    </svg>
    <small>${series.length>1 ? series[0].month+' ~ '+latest.month : latest.month}</small></div>`;
}

function dashboard(rows, updated, picker = '', capacity, car, months = monthlyCapacity(rows)) {
  const recent = rows.slice(-24);
  const latest = recent.at(-1);
  const table = recent.reverse().map(row => `<tr><td>${displayTime(row.at)}</td>
    <td>${row.battery === null ? '—' : row.battery+'%'}</td><td>${chargingNames[row.charging] || '—'}</td>
    <td>${row.km?.toLocaleString('ko-KR') ?? '—'}</td></tr>`).join('');
  return page('차량 기록',`${picker}<small>마지막 동기화 · ${displayTime(updated)} KST</small>
    <div class="stats"><div>배터리<strong>${latest.battery === null ? '—' : latest.battery+'%'}</strong></div>
    <div>누적 주행거리<strong>${latest.km === null ? '—' : latest.km.toLocaleString('ko-KR')+' km'}</strong></div></div>
    ${batteryTrend(months,capacity,updated)}
    ${car && car!=='legacy' ? `<details><summary>출고 용량 설정</summary>
      <form method="post" action="/dashboard"><input type="hidden" name="car" value="${car}">
      <label>출고 시 사용 가능 용량 (kWh)<input name="capacity" type="number" step="0.01" min="1" max="1000" inputmode="decimal" required value="${capacity ?? ''}"></label>
      <button>이 차량에 저장</button></form></details>` : ''}
    ${recent.some(row=>Number.isFinite(row.lat)) ? '<details><summary>위치 기록 · KST</summary>'+recent.filter(row=>Number.isFinite(row.lat)).map(row=>'<p>'+displayTime(row.at)+' · '+row.lat.toFixed(5)+', '+row.lon.toFixed(5)+'</p>').join('')+'</details>' : ''}
    <h2>조회 기록</h2><table><thead><tr><th>시각 KST</th><th>잔량</th><th>충전</th><th>누적 km</th></tr></thead><tbody>${table}</tbody></table>
    ${navigation}`);
}
async function usageTable(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS usage_summary (id INTEGER PRIMARY KEY, updated INTEGER, data TEXT)').run();
}
async function saveUsage(db,payload,origin) {
  const {site,kind,month,at,started,counts}=payload;
  if (site!==origin || kind!=='usage-v1' || !Number.isSafeInteger(at) || Math.abs(Date.now()-at)>120000 ||
      month!==monthKey(at) || !Number.isSafeInteger(started) || started>at || monthKey(started)!==month ||
      !counts || Object.keys(counts).length!==5 || !['list','data','command','server','unknown'].every(k=>
        Number.isSafeInteger(counts[k]) && counts[k]>=0 && counts[k]<=1e9)) return deny();
  await usageTable(db);
  await db.prepare(`INSERT INTO usage_summary VALUES (1,?,?) ON CONFLICT(id)
    DO UPDATE SET updated=excluded.updated,data=excluded.data WHERE excluded.updated>=usage_summary.updated`)
    .bind(at,JSON.stringify({month,started,counts,paused:payload.reads_paused===true,approved:payload.overage_approved===true})).run();
  return Response.json({ack:await hash(JSON.stringify(payload))},{headers});
}
async function usagePanel(db) {
  await usageTable(db);
  const rec=await db.prepare('SELECT updated,data FROM usage_summary WHERE id=1').first();
  const summary=rec && JSON.parse(rec.data);
  const month=monthKey(Date.now());
  const title=`<h2>이번 달 Tesla API <small>${month} · 전체 차량</small></h2>`;
  if (summary?.month!==month) return `<aside class="usage">${title}<p>이번 달 사용량을 기다리고 있습니다. 다음 동기화 후 표시됩니다.</p></aside>`;
  const {list,data,command,server,unknown}=summary.counts;
  // USD in thousandths. Treat list as device data for a conservative estimate.
  const cost=(list+data)*2+command, credit=10000;
  const money=n=>'$'+(n/1000).toFixed(n%10?3:2);
  const number=n=>n.toLocaleString('ko-KR');
  const used=Math.min(credit,cost), remaining=credit-used;
  const percent=used/100;
  return `<aside class="usage">${title}
    <div class="usage-line"><span>요청 · 명령 시도</span><b>${number(list+data+command+server+unknown)}회</b></div>
    <div class="usage-line"><span>할인 전 예상 비용</span><b>${money(cost)}</b></div>
    <div class="usage-line"><span>할인 후 예상 청구액</span><b>${money(cost-used)}</b></div>
    <div class="usage-line balance"><span>남은 무료 한도 추정</span><b>${money(remaining)}</b></div>
    <progress aria-label="월 할인 사용률" value="${used}" max="${credit}"></progress>
    <div class="usage-line"><span>월 $10 중 ${percent}% 사용</span><span>조회 약 ${number(Math.floor(remaining/2))}회분</span></div>
    ${summary.approved ? '<p class="budget-note">이번 달 유료 조회 허용 · 다음 달 자동 해제</p>' :
      summary.paused ? '<p class="budget-note">자동 조회 일시 중지 · 뮤즈에서 초과 사용을 승인하거나 다음 달까지 기다리세요.</p>' :
      cost>=8000 ? '<p class="budget-note">무료 한도 80% 이상 사용 · 소진 시 자동 조회가 중지됩니다.</p>' : ''}
    <small>${displayTime(rec.updated)} KST 동기화 · 이 VM 기준 추정</small>
    <details><summary>사용 내역과 계산 기준</summary>
    <p>목록 ${number(list)}회 · 상세 ${number(data)}회 · 명령 시도 ${number(command)}회</p>
    <p>목록과 상세는 회당 $0.002, 명령 실행 시도는 $0.001로 계산합니다. 4xx 응답을 포함하며 서버 오류 ${number(server)}회와 응답 미확인 ${number(unknown)}회는 비용에서 제외합니다.</p>
    <p>한국 시각 기준 이번 달 누적액입니다. 설치 전 사용량, 다른 앱과 명령 도구의 내부 요청은 반영되지 않습니다. 목록 과금 여부와 실제 청구 기준에 따라 차이가 날 수 있습니다.</p>
    <a href="https://developer.tesla.com/" target="_blank" rel="noopener noreferrer">Tesla 개발자 포털에서 확인 ↗</a></details></aside>`;
}
async function reportHistory(db,payload,origin) {
  const {site,kind,car,nonce,at,start,end}=payload;
  const now=Date.now(),day=86400000;
  if (site!==origin || kind!=='summary-v1' || typeof car!=='string' || !/^[a-f0-9]{24}$/.test(car) ||
      typeof nonce!=='string' || !ticketPattern.test(nonce) || !Number.isSafeInteger(at) || at>now || now-at>=60000 ||
      !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start<0 || end<=start || end-start>366*day ||
      (start+32400000)%day!==0 || (end+32400000)%day!==0) return deny();
  await db.prepare('CREATE TABLE IF NOT EXISTS report_nonces(id TEXT PRIMARY KEY, expires INTEGER NOT NULL)').run();
  await db.prepare('DELETE FROM report_nonces WHERE expires<=?').bind(now).run();
  const claimed=await db.prepare('INSERT OR IGNORE INTO report_nonces VALUES (?,?) RETURNING id').bind(nonce,at+60000).first();
  if (!claimed) return deny(409);
  await ensureHistory(db);
  const {cutoff}=await expireHistory(db);
  const row=await db.prepare(`WITH readings AS (
    SELECT rowid AS seq,at,json_extract(data,'$.km') AS km,json_extract(data,'$.battery') AS battery,
      json_extract(data,'$.charging') AS charging FROM samples WHERE car=? AND at>=? AND at<?
  )
  SELECT COUNT(*) AS samples,MIN(at) AS first_at,MAX(at) AS last_at,
    MIN(battery) AS min_battery,MAX(battery) AS max_battery,
    COUNT(CASE WHEN charging='Charging' THEN 1 END) AS charging_observations,
    (SELECT battery FROM readings WHERE battery IS NOT NULL ORDER BY at,seq LIMIT 1) AS first_battery,
    (SELECT battery FROM readings WHERE battery IS NOT NULL ORDER BY at DESC,seq DESC LIMIT 1) AS last_battery,
    CASE WHEN COUNT(km)>=2 THEN
    (SELECT km FROM readings WHERE km IS NOT NULL ORDER BY at DESC,seq DESC LIMIT 1) -
    (SELECT km FROM readings WHERE km IS NOT NULL ORDER BY at,seq LIMIT 1) END AS odometer_delta_km
    FROM readings`).bind(car,Math.max(start,cutoff),end).first();
  if (row.odometer_delta_km<0) row.odometer_delta_km=null;
  return Response.json({nonce,summary:row},{headers});
}
async function showHistory(request, env) {
  const form = request.method==='POST' ? await request.formData() : new FormData();
  const db = env.DB;
  await ensureHistory(db);
  if (form.has('retention')) {
    if (!['0','1','5'].includes(form.get('retention')) || form.get('accept')!=='yes') return deny(400);
    await db.prepare('INSERT OR REPLACE INTO retention VALUES (1,?)').bind(Number(form.get('retention'))).run();
  }
  const policy=policyForm((await expireHistory(db)).years)+(form.get('format')==='json'?'':await usagePanel(db));
  const {results}=await db.prepare('SELECT car,changed AS updated,name FROM car_names WHERE EXISTS (SELECT 1 FROM samples WHERE samples.car=car_names.car) ORDER BY changed DESC').all();
  if (!results.length) return page('아직 기록이 없습니다','뮤즈에서 차량 상태를 조회한 뒤 기록 동기화를 요청하세요.'+policy+navigation);
  const car = form.get('car') || results[0].car;
  if (!results.some(row=>row.car===car)) return deny();
  await db.prepare('CREATE TABLE IF NOT EXISTS car_specs (car TEXT PRIMARY KEY, capacity REAL NOT NULL)').run();
  if (form.has('capacity')) {
    const capacity = Number(form.get('capacity'));
    if (car==='legacy' || !form.has('car') || !Number.isFinite(capacity) || capacity<1 || capacity>1000) return deny(400);
    await db.prepare('INSERT OR REPLACE INTO car_specs VALUES (?,?)').bind(car,capacity).run();
  }
  const spec = await db.prepare('SELECT capacity FROM car_specs WHERE car=?').bind(car).first();
  const {n}=await db.prepare('SELECT MAX(rowid) AS n FROM samples WHERE car=?').bind(car).first();
  if (form.get('format')==='json' && (form.has('car') || results.length===1)) return downloadRows(db,car,n);
  const record=results.find(item=>item.car===car);
  const rows=(await db.prepare('SELECT data FROM samples WHERE car=? ORDER BY at DESC,rowid DESC LIMIT 24').bind(car).all()).results.reverse().map(r=>JSON.parse(r.data));
  if (!rows.length) return page('기록이 없습니다',policy+navigation);
  const start=Date.parse(monthKey(record.updated,-11)+'-01T00:00:00+09:00')-86400000;
  const interval=[];
  for await (const row of historyRows(db,car,start,n)) interval.push(row);
  const months=new Map((await db.prepare('SELECT month,data FROM old_months WHERE car=?').bind(car).all()).results.map(r=>[r.month,JSON.parse(r.data)]));
  for (const item of monthlyCapacity(interval)) months.set(item.month,item);
  const options = results.map(item=>{
    const duplicate = results.some(other=>other.car!==item.car && other.name===item.name);
    let name = item.name || '차량';
    if (!item.name || duplicate) name += ' · '+item.car.slice(0,8);
    if (item.car==='legacy') name='기존 기록 · 차량 미지정';
    const label = name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    return `<option value="${item.car}" ${car===item.car?'selected':''}>${label}</option>`;
  }).join('');
  const picker = `<form method="post" action="/dashboard">
    <label>차량 선택<select name="car">${options}</select></label>
    <div class="actions"><button>기록 보기</button><button name="format" value="json">JSON 저장</button></div></form>`;
  return dashboard(rows,record.updated,picker+policy,spec?.capacity,car,[...months.values()].sort((a,b)=>a.month.localeCompare(b.month)));
}
async function ensureHistory(db) {
  for (const sql of [
    'CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY, updated INTEGER, data TEXT)',
    'CREATE TABLE IF NOT EXISTS car_names (car TEXT PRIMARY KEY, name TEXT, changed INTEGER)',
    'CREATE TABLE IF NOT EXISTS car_history (car TEXT PRIMARY KEY, updated INTEGER, data TEXT)',
    'CREATE TABLE IF NOT EXISTS retention (id INTEGER PRIMARY KEY, years INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS samples (car TEXT, k TEXT, at INTEGER, data TEXT, PRIMARY KEY(car,k))',
    'CREATE INDEX IF NOT EXISTS sample_time ON samples(at)',
    'CREATE INDEX IF NOT EXISTS sample_car ON samples(car,at)',
    'CREATE TABLE IF NOT EXISTS old_months (car TEXT, month TEXT, data TEXT, PRIMARY KEY(car,month))'
  ]) await db.prepare(sql).run();
  // Import the old rolling snapshot before accepting any incremental writes.
  const old = await db.prepare("SELECT car,updated,data FROM car_history UNION ALL SELECT 'legacy',updated,data FROM history WHERE id=1").all();
  for (const {car,updated,data} of old.results) {
    const parsed=JSON.parse(data);
    const rows=Array.isArray(parsed)?parsed:parsed.rows;
    await db.prepare("INSERT OR IGNORE INTO samples SELECT ?, 'old-'||key, json_extract(value,'$.at'), value FROM json_each(?)")
      .bind(car,JSON.stringify(rows)).run();
    if (parsed.months) await db.prepare("INSERT OR IGNORE INTO old_months SELECT ?,json_extract(value,'$.month'),value FROM json_each(?)")
      .bind(car,JSON.stringify(parsed.months)).run();
    await db.prepare('INSERT OR IGNORE INTO car_names VALUES (?,?,?)').bind(car,'',updated).run();
    if (car==='legacy') await db.prepare('DELETE FROM history WHERE id=1 AND updated=?').bind(updated).run();
    else await db.prepare('DELETE FROM car_history WHERE car=? AND updated=?').bind(car,updated).run();
  }
}
async function expireHistory(db) {
  const years=(await db.prepare('SELECT years FROM retention WHERE id=1').first())?.years ?? 0;
  let cutoff=0;
  if (years===1 || years===5) {
    const d=new Date(Date.now()+9*3600000), month=d.getUTCMonth();
    d.setUTCFullYear(d.getUTCFullYear()-years);
    if (month!==d.getUTCMonth()) d.setUTCDate(0);
    cutoff=d.getTime()-9*3600000;
    await db.prepare('DELETE FROM samples WHERE at<?').bind(cutoff).run();
    await db.prepare('DELETE FROM old_months WHERE month<=?').bind(monthKey(cutoff)).run();
  }
  return {years,cutoff};
}
function policyForm(years) {
  const choices=[[1,'1년'],[5,'5년'],[0,'무제한']];
  return `<details><summary>기록 보유기간 · ${choices.find(([y])=>y===years)[1]}</summary>
  <form method="post" action="/dashboard"><label>모든 차량의 D1 기록<select name="retention">
  ${choices.map(([y,label])=>`<option value="${y}" ${y===years?'selected':''}>${label}</option>`).join('')}</select></label>
  <label><input type="checkbox" name="accept" value="yes" required>기간이 지난 기록은 즉시 삭제되며 복구할 수 없습니다.</label>
  <button>보유기간 저장</button></form></details>`;
}
async function* historyRows(db,car,start,end) {
  let at=start, id=0;
  for (;;) {
    const {results}=await db.prepare('SELECT rowid AS n,at,data FROM samples WHERE car=? AND (at,rowid)>(?,?) AND rowid<=? ORDER BY at,rowid LIMIT 2000')
      .bind(car,at,id,end).all();
    for (const row of results) {
      at=row.at; id=row.n;
      yield JSON.parse(row.data);
    }
    if (results.length<2000) return;
  }
}
function downloadRows(db,car,end) {
  const iterator=historyRows(db,car,0,end);
  let first=true;
  return new Response(new ReadableStream({
    start(c){c.enqueue(encoder.encode('['));},
    async pull(c){
      const {done,value}=await iterator.next();
      if (done) {c.enqueue(encoder.encode(']'));c.close();return;}
      c.enqueue(encoder.encode((first?'':',')+JSON.stringify(value)));
      first=false;
    }
  }),{headers:{...headers,'Content-Type':'application/json',
    'Content-Disposition':'attachment; filename="vehicle-'+car.slice(0,8)+'.json"'}});
}
async function saveHistory(db, payload, origin) {
  const {site,kind,rows,at,car} = payload;
  if (typeof car!=='string' || !/^[a-f0-9]{24}$/.test(car)) return deny();
  if (site!==origin || kind!=='append-v1' || !Number.isSafeInteger(at) || Math.abs(Date.now()-at)>120000 ||
      !Array.isArray(rows) || rows.length>500 || typeof payload.location!=='boolean') return deny();
  const clean = [];
  for (const {at,battery,charging,km,energy,lat,lon,k} of rows) {
    if (typeof k!=='string' || !ticketPattern.test(k)) return deny();
    if (!Number.isSafeInteger(at) || at<0 || at> Date.now()+120000 ||
        !(battery===null || (Number.isFinite(battery) && battery>=0 && battery<=100)) ||
        !(km===null || (Number.isSafeInteger(km) && km>=0)) ||
        !(charging===null || (typeof charging==='string' && Object.hasOwn(chargingNames,charging)))) return deny();
    const row = {at,battery,charging,km};
    if (Number.isFinite(energy) && energy>=0) row.energy=energy;
    if (Number.isFinite(lat) && Math.abs(lat)<=90 && Number.isFinite(lon) && Math.abs(lon)<=180) {
      row.lat=lat;
      row.lon=lon;
    }
    clean.push({k,at,row});
  }
  if (new Set(clean.map(x=>x.k)).size!==clean.length) return deny();
  await ensureHistory(db);
  const {cutoff}=await expireHistory(db);
  const retained=clean.filter(x=>x.at>=cutoff);
  const name = typeof payload.name==='string' ? payload.name.trim().slice(0,100) : '';
  await db.prepare('INSERT INTO car_names VALUES (?,?,?) ON CONFLICT(car) DO UPDATE SET name=excluded.name,changed=excluded.changed WHERE car_names.changed<=excluded.changed')
    .bind(car,name,at).run();
  if (retained.length) {
    const batch=JSON.stringify(retained);
    await db.prepare(`INSERT INTO samples(car,k,at,data)
      SELECT ?, json_extract(value,'$.k'),json_extract(value,'$.at'),json_extract(value,'$.row')
      FROM json_each(?) WHERE true ON CONFLICT(car,k) DO NOTHING`).bind(car,batch).run();
    await db.prepare(`DELETE FROM samples WHERE car=? AND k LIKE 'old-%' AND at IN (SELECT json_extract(value,'$.at') FROM json_each(?))`).bind(car,batch).run();
  }
  if (!payload.location) await db.prepare(`UPDATE samples SET data=json_remove(data,'$.lat','$.lon') WHERE car=? AND json_type(data,'$.lat') IS NOT NULL`).bind(car).run();
  return Response.json({ack:await hash(JSON.stringify(payload)),stored:retained.length,expired:clean.length-retained.length},{headers});
}

async function authorizeVM(request, db, origin) {
  const { message, signature } = await request.json();
  if (typeof message !== 'string' || message.length > 180000 || typeof signature !== 'string' || signature.length > 100) return deny();
  const key = await crypto.subtle.importKey('spki', bytes(verifier), {name:'ECDSA',namedCurve:'P-256'}, false, ['verify']);
  const valid = await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'}, key, bytes(signature), encoder.encode(message));
  if (!valid) return deny();
  const payload = JSON.parse(message);
  if (new URL(request.url).pathname === '/summary') return reportHistory(db,payload,origin);
  if (new URL(request.url).pathname === '/usage') return saveUsage(db,payload,origin);
  if (new URL(request.url).pathname === '/history') return saveHistory(db,payload,origin);
  const { id, receiver, pickup, expires, site, commands, location } = payload;
  if (site !== origin || !ticketPattern.test(id) || !ticketPattern.test(pickup) ||
      !Number.isSafeInteger(expires) || expires <= Date.now() || expires > Date.now()+610000) return deny();
  await db.prepare('CREATE TABLE IF NOT EXISTS nva (id TEXT PRIMARY KEY, receiver TEXT, pickup TEXT, expires INTEGER, commands INTEGER, state TEXT UNIQUE, browser TEXT, packet TEXT)').run();
  await db.prepare('DELETE FROM nva WHERE expires<=?').bind(Date.now()).run();
  await db.prepare('INSERT INTO nva (id,receiver,pickup,expires,commands) VALUES (?,?,?,?,?)')
    .bind(id,receiver,pickup,expires,(commands === true ? 1 : 0) + (location === true ? 2 : 0)).run();
  return new Response(null,{status:201, headers});
}
async function seal(receiver, data, id) {
  const rsa = await crypto.subtle.importKey('spki', bytes(receiver), {name:'RSA-OAEP',hash:'SHA-256'}, false, ['encrypt']);
  const secret = crypto.getRandomValues(new Uint8Array(32));
  const aes = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(id)}, aes, encoder.encode(JSON.stringify(data)));
  const wrapped = await crypto.subtle.encrypt({name:'RSA-OAEP'}, rsa, secret);
  return JSON.stringify({iv:base64(iv), wrapped:base64(wrapped), cipher:base64(cipher)});
}
const tokenUrl = 'https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/token';
function postForm(fields) { return {method:'POST',body:new URLSearchParams(fields)}; }
async function tesla(url, options) {
  // Manual mode also works on Workers without fetch_redirect_error.
  const response=await fetch(url, {...options,redirect:'manual',signal:AbortSignal.timeout(12000)});
  if (response.type==='opaqueredirect' || (response.status>=300 && response.status<400))
    throw new Error('unexpected_tesla_redirect');
  return response;
}
function failed(step, response, registered = false, lookupDomain) {
  const id = response.headers.get('x-txid') || '';
  const tx = /^[a-zA-Z0-9-]{1,100}$/.test(id) ? ' · txid ' + id : '';
  if (lookupDomain && response.status===403) {
    return page('Tesla 요청을 확인하세요', `<p>${step} · HTTP 403${tx}</p>
      <p>${registered ? '등록 요청은 성공했습니다. ' : ''}파트너 인증 후 공개 키 조회가 거부됐습니다. 재등록 전에 기존 Tesla 앱과 아래 허용 출처를 확인하세요.</p>
      <p>Allowed Origin · https://${lookupDomain}</p>`,400);
  }
  return page('Tesla 요청을 확인하세요', `<p>${step} · HTTP ${response.status}${tx}</p>
    <p>${registered ? '등록 요청은 성공했습니다. ' : ''}앱의 허용 출처와 지역을 확인한 뒤 공개 키 조회부터 진행하세요. 403만으로 등록 여부를 판단할 수 없습니다.</p>`, 400);
}
async function keyMatches(value) {
  if (typeof value !== 'string') return false;
  if (value.startsWith('-----BEGIN PUBLIC KEY-----')) {
    return value.replace(/-----[^-]+-----|\s/g,'') === vehicleKey;
  }
  const key = await crypto.subtle.importKey('spki',bytes(vehicleKey),{name:'ECDSA',namedCurve:'P-256'},true,['verify']);
  return value.toLowerCase() === hex(await crypto.subtle.exportKey('raw',key));
}
async function begin(request, env, id, app) {
  const form = await request.formData();
  const ctx = await accessContext(request,env);
  const error = await passwordCheck(ctx,env,form.get('password'));
  if (error) return page('연결 인증 실패',error.status===429?'15분 뒤 새 연결 링크로 다시 시도하세요.':'뒤로 돌아가 관리자 비밀번호를 확인하세요.',error.status);
  const register = form.get('mode') === 'register';
  const browser = random(), state = random();
  const claim = await env.DB.prepare('UPDATE nva SET state=?, browser=? WHERE id=? AND expires>? AND state IS NULL RETURNING commands')
    .bind(state,await hash(browser),id,Date.now()).first();
  if (!claim) return deny(410);
  const {client_id,client_secret,audience,redirect_uri} = app;
  const partner = await tesla(tokenUrl,postForm({client_id,client_secret,audience,grant_type:'client_credentials',scope:'openid vehicle_device_data'}));
  if (!partner.ok) return failed('파트너 인증',partner);
  const {access_token} = await partner.json();
  if (!access_token) return deny(502);
  const authorization = {Authorization:'Bearer '+access_token};
  const base = audience + '/api/1/partner_accounts';
  const domain = new URL(redirect_uri).hostname;
  if (register) {
    const result = await tesla(base,{method:'POST',headers:{...authorization,'Content-Type':'application/json'},body:JSON.stringify({domain})});
    if (!result.ok) return failed('파트너 등록 POST',result);
  }
  const lookup = await tesla(base+'/public_key?domain='+domain,{headers:authorization});
  if (!lookup.ok) return failed('공개 키 조회',lookup,register,domain);
  if (!await keyMatches((await lookup.json()).response?.public_key)) return page('등록 키 확인 실패','VM과 Tesla의 공개 키 일치 여부를 확인할 수 없습니다.',409);
  const url = new URL('https://auth.tesla.com/oauth2/v3/authorize');
  url.search = new URLSearchParams({client_id,redirect_uri,state,nonce:random(),response_type:'code',scope:'openid offline_access vehicle_device_data' + ((claim.commands & 1) ? ' vehicle_cmds vehicle_charging_cmds' : '') + ((claim.commands & 2) ? ' vehicle_location' : ''),prompt_missing_scopes:'true'});
  return new Response(null,{status:303,headers:{...headers,Location:url.href,'Set-Cookie':cookie(browser,600)}});
}
async function finish(request, env, params, app) {
  const browser = request.headers.get('Cookie')?.match(/(?:^|; *)__Host-nva=([a-f0-9]{64})(?:;|$)/)?.[1];
  const state = params.get('state'), code = params.get('code');
  if (!browser || !ticketPattern.test(state) || params.getAll('state').length !== 1) return deny();
  if (!code || params.getAll('code').length !== 1 || params.has('error')) return page('승인을 완료하지 못했습니다','뮤즈에서 새 연결을 시작하세요.',400);
  const session = await env.DB.prepare('UPDATE nva SET browser=NULL WHERE state=? AND browser=? AND expires>? RETURNING id,receiver')
    .bind(state,await hash(browser),Date.now()).first();
  if (!session) return page('연결 링크가 만료됐어요','뮤즈에서 새 연결 링크를 요청하세요.',410);
  const result = await tesla(tokenUrl,postForm({...app,code,grant_type:'authorization_code'}));
  if (!result.ok) return failed('로그인 코드 교환',result);
  const {access_token,refresh_token,expires_in} = await result.json();
  if (!access_token || !refresh_token || !Number.isFinite(expires_in) || expires_in<=0) return deny(502);
  const packet = await seal(session.receiver,{client_id:app.client_id,region:env.NVA_REGION,
    access_token,refresh_token,expires_at:Date.now()+expires_in*1000},session.id);
  const saved = await env.DB.prepare('UPDATE nva SET packet=?,expires=? WHERE id=? AND expires>? RETURNING id')
    .bind(packet,Date.now()+300000,session.id,Date.now()).first();
  if (!saved) return deny(410);
  return new Response(null,{status:303,headers:{...headers,Location:'/connected','Set-Cookie':cookie('',0)}});
}
async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname==='/index.html' ? '/' : url.pathname==='/callback.html' ? '/callback' : url.pathname;
  if (path==='/.well-known/appspecific/com.tesla.3p.public-key.pem') {
    const asset=await env.ASSETS.fetch(request);
    const reply=new Response(asset.body,asset);
    reply.headers.set('X-NAALab-Release','INSTALL_VERSION');
    reply.headers.set('Cache-Control','no-store');
    return reply;
  }
  const managed = ['/','/login','/settings','/logout','/passkey','/dashboard'].includes(path);
  if (!managed && !['/summary','/usage','/history','/setup','/callback','/connected','/pair','/receive'].includes(path)) return env.ASSETS.fetch(request);
  if (url.protocol !== 'https:' || url.hostname !== env.NVA_DOMAIN) return deny();
  if (!env.DB || !env.NVA_CLIENT_ID || !env.NVA_CLIENT_SECRET || !['na','eu'].includes(env.NVA_REGION) ||
      !env.SETUP_PASSWORD || env.SETUP_PASSWORD.length < 20) return page('설정이 필요합니다','Cloudflare 프로덕션 바인딩과 비밀 설정을 확인하세요.',503);
  if (managed) return browserAccess(request,env,path);
  const app = {client_id:env.NVA_CLIENT_ID,client_secret:env.NVA_CLIENT_SECRET,
    audience:'https://fleet-api.prd.'+env.NVA_REGION+'.vn.cloud.tesla.com',redirect_uri:url.origin+'/callback'};
  const id = url.searchParams.get('id');
  const db = env.DB;
  if (request.method === 'GET') {
    if (path === '/callback') return finish(request,env,url.searchParams,app);
    if (path === '/connected') return page('뮤즈로 돌아가세요','<p>승인 후 5분 안에 뮤즈에 아래 문구를 보내세요.</p><blockquote>인증 결과 받아 줘</blockquote><small>뮤즈가 연결 완료를 확인하면 이 창을 닫으세요.</small>');
    if (path !== '/setup' || !ticketPattern.test(id)) return page('뮤즈에서 시작하세요','뮤즈에서 발급한 개인 연결 링크를 열어 주세요.',400);
    const session = await db.prepare('SELECT commands FROM nva WHERE id=? AND expires>? AND state IS NULL').bind(id,Date.now()).first();
    if (!session) return page('연결 링크가 만료됐어요','뮤즈에서 새 연결 링크를 요청하세요.',410);
    return page('Tesla 계정 연결',`<dl>
      <div><dt>개인 사이트</dt><dd>${url.hostname}</dd></div>
      <div><dt>등록 지역</dt><dd>${env.NVA_REGION.toUpperCase()}</dd></div>
      <div><dt>요청 권한</dt><dd>${(session.commands & 1) ? '차량 조회 · 차량 및 충전 제어' : '차량 조회'}${(session.commands & 2) ? ' · 위치' : ''}</dd></div></dl>
      <form method="post"><label>개인 설정 암호<input required type="password" name="password" autocomplete="current-password" placeholder="Cloudflare에서 지정한 암호"></label>
      <button name="mode" value="verify">등록 키 확인 후 Tesla 로그인</button>
      <details><summary>처음 파트너 등록을 하시나요?</summary>
      <p>이 앱과 지역에 등록 요청을 보낸 적이 없을 때만 선택하세요.</p>
      <button name="mode" value="register">파트너 등록 후 로그인</button></details></form>`);
  }
  if (request.method !== 'POST') return deny(405);
  if (path === '/setup' && request.headers.get('Origin') === url.origin && ticketPattern.test(id)) return begin(request,env,id,app);
  if (request.headers.get('Content-Type') !== 'application/json') return deny();
  if (path === '/summary' || path === '/pair' || path === '/usage' || path === '/history') {
    return authorizeVM(request,db,url.origin);
  }
  if (path !== '/receive') return deny();
  const body = await request.json();
  if (!ticketPattern.test(body.id) || !ticketPattern.test(body.secret)) return deny();
  const row = await db.prepare('DELETE FROM nva WHERE id=? AND pickup=? AND expires>? AND packet IS NOT NULL RETURNING packet')
    .bind(body.id,await hash(body.secret),Date.now()).first();
  return row ? new Response(row.packet,{headers}) : deny(410);
}
export default {async fetch(request,env) {
  try { return await handle(request,env); }
  catch { return page('처리를 완료하지 못했습니다','설정과 연결 상태를 확인하세요. 등록 결과가 불확실하면 다음 연결에서 공개 키 조회를 선택하세요.',502); }
}};
