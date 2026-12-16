// Translate application templates before deployment, never user data or live HTML.
const phrases = {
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
  '기록이 없습니다':'No readings','기존 기록 · 차량 미지정':'Earlier history · Unassigned','차량 선택':'Select vehicle','기록 보기':'View history','JSON 저장':'Save JSON',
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
export function localizedWorker(worker,access,screen) {
  const make=(language,translate)=> {
    const code=translate(worker).replace("'INSTALL_SCREEN'",()=>JSON.stringify(translate(screen)))
      .replace('export default {async fetch','return {async fetch');
    return 'const '+language+'Site=(()=>{\n'+translate(access)+'\n'+code+'\n})();';
  };
  return [make('ko',s=>s),make('en',english),preferredLanguage.toString(),
    "export default {fetch(request,env){return (preferredLanguage(request.headers.get('Accept-Language'))==='ko'?koSite:enSite).fetch(request,env);}}"].join('\n');
}
