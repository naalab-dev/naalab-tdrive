// Translate application templates before deployment, never user data or live HTML.
const phrases = {
  '차량 사양':'Vehicle specifications','트림':'Trim','외장 색상':'Exterior color','휠 종류':'Wheel type','생산 공장':'Factory',
  '판매 지역 코드':'Sales market code','운행 국가 코드':'Operating country code','사양 저장':'Save specifications','저장한 사양과 Radar 정보가 다릅니다. 변경하려면 참여를 철회한 뒤 다시 참여하세요.':'Saved specifications differ from Radar. Withdraw and rejoin to change your Radar details.',
  '빈칸은 자동값을 사용합니다. 국가 코드는 두 글자로 입력하세요.':'Leave fields blank to use detected values. Use two-letter country codes.',
  '기존 출고 용량과 Radar 등록 정보는 자동으로 바뀌지 않습니다.':'Saved original capacity and Radar registration stay unchanged until you update them.',
  'Radar 삭제 대기 · 전송 중지':'Radar deletion pending · sharing stopped','삭제 재시도':'Retry deletion','Radar 외부 통계 참여':'Share statistics with Radar',
  'NAALab Radar (naalab-radar.pages.dev)에 랜덤 ID, 모델, 연식, 국가, 펌웨어와 FSD 버전을 지금부터 최신 기록 동기화 시 전송합니다. 참여는 선택입니다. 집계와 차량 비교에 사용하며, 90일간 수신이 없으면 다음 통계 조회 시 삭제합니다. 철회 시 원격 삭제를 요청합니다.':'Optional sharing sends your random ID, model, year, country, firmware and FSD version to NAALab Radar (naalab-radar.pages.dev) now and at history sync for statistics and comparisons. Inactive reports are deleted on the next stats read after 90 days. Withdrawal requests remote deletion.',
  '모델':'Model','연식':'Model year','국가 코드':'Country code','이 차량의 외부 통계 전송에 별도로 동의합니다.':'I consent to external sharing for this vehicle.','Radar 전송 시작':'Start Radar sharing',
  '더 높은 펌웨어 버전 사용 비율':'Share on higher firmware versions','비교 가능한 차량이 부족하거나 버전이 미확인입니다.':'Insufficient observations or unknown firmware.',
  '전송 완료':'Sent','전송 대기':'Pending','같은 국가·모델·연식의 다른 참여 차량 20대 이상이 기준입니다. 실제 업데이트 가능 여부나 확률을 의미하지 않습니다.':'Compared with at least 20 other vehicles of the same model, year and country. This does not establish update eligibility or probability.',
  '내 차량 버전 비교':'Compare my version','최신 기록 다시 전송':'Resend latest reading','Radar 요청 실패 · 다시 시도하세요.':'Radar request failed. Please retry.',
  'FSD 버전':'FSD version','미확인':'Unknown',
  '커뮤니티 통계':'Community statistics','꺼짐':'Off','참여하지 않음':'Do not participate','참여 중':'Opted in','참여 중 · ID 동기화 대기':'Opted in · ID sync pending',
  '이 차량의 중복 집계를 막기 위한 랜덤 ID를 뮤즈 VM에 저장하고 개인 D1에 백업합니다. Radar 전송은 별도 동의가 필요합니다.':'A random ID prevents duplicate counts for this vehicle. Your VM and D1 keep it. Radar sharing requires separate consent.',
  '철회하면 개인 D1에서 즉시 삭제하고 다음 동기화 때 VM에서도 삭제합니다.':'Withdrawing deletes the ID from D1 immediately and from the VM on the next sync.',
  '참여 철회 및 ID 삭제':'Withdraw and delete ID','이 차량의 통계 참여 설정과 ID 저장에 동의하시겠어요?':'Save this vehicle’s participation setting and ID?',
  '동의하고 이 차량만 참여':'Agree and opt in this vehicle',
  '내 차고':'My Garage',
  '배터리 잔량':'Battery level','기록 간 주행거리':'Distance between readings','차트를 그릴 기록이 부족합니다.':'More readings are needed for this chart.',
  '파트너 인증 후 공개 키 조회가 거부됐습니다. 재등록 전에 기존 Tesla 앱과 아래 허용 출처를 확인하세요.':'Public key lookup was denied after partner authentication. Check the existing Tesla app and allowed origin below before registering again.',
  '개인 차량 연결':'Personal vehicle connection',
  '비밀번호와 인증 주소는 채팅에 공유하지 마세요.':'Keep passwords and authorization links out of chat.',
  '충전 중':'Charging','충전 완료':'Complete','충전 중단':'Stopped','분리됨':'Disconnected','준비 중':'Starting','전원 없음':'No power',
  '월별 배터리 컨디션':'Monthly battery health','출고 시 사용 가능 용량을 등록하세요.':'Enter the original usable battery capacity.',
  '비교할 충전 기록이 부족합니다.':'More charging data is needed for an estimate.',
  '추정':'Estimate','출고 시 ':'Original capacity ',' kWh 대비 · 충전 ':' kWh · ','구간':' sessions',
  '차량 기록':'Vehicle history','마지막 동기화':'Last sync','배터리':'Battery','누적 주행거리':'Odometer',
  '출고 용량 설정':'Set original capacity','출고 시 사용 가능 용량 (kWh)':'Original usable capacity (kWh)',
  '이 차량에 저장':'Save for this vehicle','위치 기록':'Location history','조회 기록':'Recent readings','시각 KST':'Time (KST)','잔량':'Battery','충전':'Charging','누적 km':'Odometer (km)',
  '이번 달 Tesla API':'Tesla API this month','전체 차량':'All vehicles',
  '이번 달 사용량을 기다리고 있습니다. 다음 동기화 후 표시됩니다.':'Usage for this month will appear after the next sync.',
  '요청 · 명령 시도':'Requests and command attempts','할인 전 예상 비용':'Estimated cost','할인 후 예상 청구액':'Estimated bill after discount',
  '남은 무료 한도 추정':'Estimated credit left','월 할인 사용률':'Monthly credit used',
  '월 $10 중 ':'','% 사용':'% of $10 used','조회 약 ':'About ','회분':' reads',
  '이번 달 유료 조회 허용 · 다음 달 자동 해제':'Paid reads allowed until the end of this month.',
  '자동 조회 일시 중지 · 뮤즈에서 초과 사용을 승인하거나 다음 달까지 기다리세요.':'Automatic reads paused. Approve paid use in Muse or wait until next month.',
  '무료 한도 80% 이상 사용 · 소진 시 자동 조회가 중지됩니다.':'At least 80% of your credit is used. Automatic reads will pause when it runs out.',
  'KST 동기화 · 이 VM 기준 추정':'KST · Estimate from this VM at last sync',
  '사용 내역과 계산 기준':'Usage and pricing assumptions',
  '목록 ':'List requests ','상세 ':'Data requests ','명령 시도 ':'Command attempts ',
  '목록과 상세는 회당 $0.002, 명령 실행 시도는 $0.001로 계산합니다. 4xx 응답을 포함하며 서버 오류 ':'We estimate $0.002 per list or data request and $0.001 per command attempt. We include 4xx responses and exclude server errors (',
  '회와 응답 미확인 ':') and unconfirmed requests (','회는 비용에서 제외합니다.':').','회':'',
  '한국 시각 기준 이번 달 누적액입니다. 설치 전 사용량, 다른 앱과 명령 도구의 내부 요청은 반영되지 않습니다. 목록 과금 여부와 실제 청구 기준에 따라 차이가 날 수 있습니다.':'Month to date in Korea time. Earlier usage, other apps and internal command requests are excluded. Actual Tesla charges may differ.',
  'Tesla 개발자 포털에서 확인':'Open Tesla developer portal',
  '아직 기록이 없습니다':'No readings yet','뮤즈에서 차량 상태를 조회한 뒤 기록 동기화를 요청하세요.':'Ask Muse to read vehicle status and sync the history.',
  '기록이 없습니다':'No readings','기존 기록 · 차량 미지정':'Earlier history · Unassigned','차량 선택':'Select vehicle','기록 보기':'View history','CSV 다운로드':'Download CSV','전날 대비':'vs. previous day','전체 기록':'All readings','최근 기록':'Recent readings',
  '기록 시각':'Recorded at','충전 상태':'Charging state','충전량':'Charge added','위도':'Latitude','경도':'Longitude',
  '이번 달 API 무료 한도':'Monthly API credit','남음':'left','전체 차량 기준':'All vehicles',
  '1년':'1 year','5년':'5 years','무제한':'Unlimited','기록 보유기간':'History retention','모든 차량의 D1 기록':'D1 history for all vehicles',
  '기간이 지난 기록은 즉시 삭제되며 복구할 수 없습니다.':'Expired readings will be deleted immediately and cannot be restored.',
  '보유기간 저장':'Save retention period','Tesla 요청을 확인하세요':'Check the Tesla request',
  '등록 요청은 성공했습니다. ':'Registration succeeded. ',
  '앱의 허용 출처와 지역을 확인한 뒤 공개 키 조회부터 진행하세요. 403만으로 등록 여부를 판단할 수 없습니다.':'Check the allowed origin and region, then look up the public key. A 403 alone does not establish registration status.',
  '연결 인증 실패':'Authentication failed','15분 뒤 새 연결 링크로 다시 시도하세요.':'Try again in 15 minutes with a new link.',
  '뒤로 돌아가 관리자 비밀번호를 확인하세요.':'Go back and check the administrator password.',
  '파트너 인증':'Partner authentication','파트너 등록 POST':'Partner registration POST','공개 키 조회':'Public key lookup',
  '등록 키 확인 실패':'Key verification failed','VM과 Tesla의 공개 키 일치 여부를 확인할 수 없습니다.':'Could not verify that the VM and Tesla public keys match.',
  '승인을 완료하지 못했습니다':'Authorization incomplete','뮤즈에서 새 연결을 시작하세요.':'Start a new connection in Muse.',
  '연결 링크가 만료됐어요':'Connection link expired','뮤즈에서 새 연결 링크를 요청하세요.':'Ask Muse for a new connection link.',
  '로그인 코드 교환':'Authorization code exchange','설정이 필요합니다':'Setup required',
  'Cloudflare 프로덕션 바인딩과 비밀 설정을 확인하세요.':'Check your Cloudflare production bindings and secrets.',
  '뮤즈로 돌아가세요':'Return to Muse','승인 후 5분 안에 뮤즈에 아래 문구를 보내세요.':'Send this message to Muse within five minutes of approval.',
  '인증 결과 받아 줘':'Collect my authorization result','뮤즈가 연결 완료를 확인하면 이 창을 닫으세요.':'Close this window once Muse confirms the connection.',
  '뮤즈에서 시작하세요':'Start in Muse','뮤즈에서 발급한 개인 연결 링크를 열어 주세요.':'Open your personal connection link from Muse.',
  'Tesla 계정 연결':'Connect your Tesla account','개인 사이트':'Personal site','등록 지역':'Region','요청 권한':'Permissions',
  '차량 조회 · 차량 및 충전 제어':'Vehicle data, vehicle and charging controls','차량 조회':'Vehicle data','위치':'Location',
  '개인 설정 암호':'Setup password','Cloudflare에서 지정한 암호':'Password set in Cloudflare',
  '등록 키 확인 후 Tesla 로그인':'Verify key and sign in to Tesla','처음 파트너 등록을 하시나요?':'First partner registration?',
  '이 앱과 지역에 등록 요청을 보낸 적이 없을 때만 선택하세요.':'Only use this if you have never requested registration for this app in this region.',
  '파트너 등록 후 로그인':'Register partner and sign in','처리를 완료하지 못했습니다':'Request incomplete',
  '설정과 연결 상태를 확인하세요. 등록 결과가 불확실하면 다음 연결에서 공개 키 조회를 선택하세요.':'Check your settings and connection. If registration is uncertain, verify the key on the next attempt.',
  '차량 기록 로그인':'Sign in to vehicle history','개인 차량의 운행·충전 기록을 확인하세요.':'View your driving and charging history.',
  '관리자 비밀번호':'Administrator password','개인 설정 비밀번호':'Your setup password','로그인':'Sign in',
  '패스키로 로그인':'Sign in with a passkey','로그인은 24시간 유지됩니다.':'Sessions last up to 24 hours.',
  '등록됨':'Registered','사용 안 함':'Off','패스키 해제':'Remove passkey','이 기기에 패스키 등록':'Register a passkey on this device',
  '패스키':'Passkey','비밀번호 로그인은 계속 사용할 수 있습니다. 새 패스키로 교체하려면 기존 등록을 해제하세요.':'Password sign-in stays available. Remove the current passkey before replacing it.',
  'Cloudflare 설정에서 패스키 사용을 껐습니다.':'Passkeys are disabled in Cloudflare settings.',
  '로그인 설정':'Sign-in settings','기록으로 돌아가기':'Back to history','로그아웃':'Sign out',
  '로그인 시도가 제한되었습니다. 약 ':'Too many attempts. Try again in about ','분 뒤 다시 시도하세요.':' minutes.',
  '로그인 정보를 확인하세요. 남은 시도 ':'Check your credentials. Remaining attempts ',
  '차량 관리자':'Vehicle owner','차량':'Vehicle',
  '시도가 제한됐습니다. 15분 뒤 다시 시도하세요.':'Too many attempts. Try again in 15 minutes.',
  '인증 정보를 확인하고 다시 시도하세요.':'Check your credentials and try again.',
  '패스키를 지원하는 브라우저에서 열어 주세요.':'Use a browser that supports passkeys.',
  '인증을 기다리고 있습니다.':'Waiting for verification.',
  '패스키 요청을 완료하지 못했습니다. 다시 시도하거나 비밀번호를 사용하세요.':'Passkey request failed. Try again or use your password.'
};
const pattern=new RegExp(Object.keys(phrases).sort((a,b)=>b.length-a.length)
  .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu');
function english(source) {
  const translated=source.replace(pattern,key=>phrases[key]).replaceAll('ko-KR','en-US')
    .replaceAll('lang="ko"','lang="en"').replaceAll("'Content-Language':'ko'","'Content-Language':'en'");
  if (/[가-힣]/u.test(translated)) throw new Error('Missing English translation');
  return translated;
}
export function localizedPasskey(source) {
  return 'if(document.documentElement.lang==="ko"){\n'+source+'\n}else{\n'+english(source)+'\n}';
}
export function preferredLanguage(header) {
  const choices=(header||'').split(',').map(item=>{
    const [tag,...params]=item.trim().toLowerCase().split(';');
    const q=params.map(p=>p.trim()).find(p=>p.startsWith('q='));
    return {lang:tag.trim().split('-')[0],weight:q?Number(q.slice(2)):1};
  }).filter(x=>['ko','en'].includes(x.lang)&&x.weight>0&&x.weight<=1);
  return choices.sort((a,b)=>b.weight-a.weight)[0]?.lang || 'en';
}
export function localizedWorker(worker,access,screen,decorate=s=>s) {
  const make=(language,translate)=> {
    const code=translate(worker).replace("'INSTALL_SCREEN'",()=>JSON.stringify(decorate(translate(screen))))
      .replace('export default {async fetch','return {async fetch');
    return 'const '+language+'Site=(()=>{\n'+translate(access)+'\n'+code+'\n})();';
  };
  return [make('ko',s=>s),make('en',english),preferredLanguage.toString(),
    "export default {fetch(request,env){return (preferredLanguage(request.headers.get('Accept-Language'))==='ko'?koSite:enSite).fetch(request,env);}}"].join('\n');
}
