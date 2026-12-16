const loginWindow = 900000;
const sessionLife = 86400000;
const authCookie = '__Host-vehicle';
const passkeyCookie = '__Host-challenge';
const sessionCookie = (name,token,seconds) =>
  `${name}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${seconds}`;
function readCookie(request,name) {
  const entry = request.headers.get('Cookie')?.split(/; */).find(item=>item.startsWith(name+'='));
  const token = entry?.slice(name.length+1);
  return ticketPattern.test(token) ? token : '';
}
function redirect(path, extra={}) {
  return new Response(null,{status:303,headers:{...headers,Location:path,...extra}});
}
async function accessContext(request,env) {
  const db = env.DB;
  await db.prepare('CREATE TABLE IF NOT EXISTS access_data (id TEXT PRIMARY KEY, value TEXT NOT NULL, expires INTEGER NOT NULL)').run();
  const version = await hash('nva-login:'+env.NVA_DOMAIN+':'+env.SETUP_PASSWORD);
  const key = async (kind,id) => kind+':'+await hash(version+':'+id);
  const session = await key('session',readCookie(request,authCookie));
  const ip = await key('tries',request.headers.get('CF-Connecting-IP') || 'local');
  const credential = await key('passkey','owner');
  const enabled = env.NVA_PASSKEYS !== 'off';
  async function get(id) {
    const row = await db.prepare('SELECT value FROM access_data WHERE id=? AND expires>?').bind(id,Date.now()).first();
    return row ? JSON.parse(row.value) : null;
  }
  async function save(id,data,ttl) {
    await db.prepare('DELETE FROM access_data WHERE expires<=?').bind(Date.now()).run();
    await db.prepare('INSERT OR REPLACE INTO access_data VALUES(?,?,?)').bind(id,JSON.stringify(data),Date.now()+ttl).run();
  }
  const remove = id => db.prepare('DELETE FROM access_data WHERE id=?').bind(id).run();
  const principal = await get(session);
  const passkey = enabled ? await get(credential) : null;
  const loggedIn = principal && (principal.method==='password' || (passkey && principal.method===passkey.id));
  return {db,key,session,ip,credential,enabled,get,save,remove,passkey,loggedIn};
}
function loginPage(useKey, error='', status=200,extra={}) {
  return page('차량 기록 로그인',`
    <p>개인 차량의 운행·충전 기록을 확인하세요.</p>
    ${error ? '<p class="error" role="alert">'+error+'</p>' : ''}
    <form method="post" action="/login">
      <label>관리자 비밀번호<input name="password" type="password" maxlength="1024" autocomplete="current-password" required placeholder="개인 설정 비밀번호"></label>
      <button>로그인</button>
    </form>
    ${useKey ? '<button class="soft" data-passkey="login" type="button">패스키로 로그인</button><script defer src="/passkey.js"></script>' : ''}
    <p id="notice" role="status"></p><small>로그인은 24시간 유지됩니다.</small>`,status,extra);
}
function settings(ctx) {
  const title = ctx.passkey ? '등록됨' : '사용 안 함';
  const action = ctx.passkey ? 'remove' : 'register';
  const button = ctx.passkey ? '패스키 해제' : '이 기기에 패스키 등록';
  const controls = ctx.enabled ? `<p>패스키 · ${title}</p>
    <label>관리자 비밀번호<input type="password" id="confirm" autocomplete="current-password" required></label>
    <button type="button" data-passkey="${action}">${button}</button>
    <p id="notice" role="status"></p>
    <small>비밀번호 로그인은 계속 사용할 수 있습니다. 새 패스키로 교체하려면 기존 등록을 해제하세요.</small>
    <script defer src="/passkey.js"></script>` : '<p>Cloudflare 설정에서 패스키 사용을 껐습니다.</p>';
  return page('로그인 설정',controls+'<a href="/dashboard">기록으로 돌아가기</a>'+logoutForm);
}
const logoutForm = '<form method="post" action="/logout"><button class="soft">로그아웃</button></form>';
const navigation = '<a href="/settings">로그인 설정 · 패스키</a>'+logoutForm;
function blocked(seconds) {
  return loginPage(false,'로그인 시도가 제한되었습니다. 약 '+Math.ceil(seconds/60)+'분 뒤 다시 시도하세요.',429,{'Retry-After':String(seconds)});
}
async function checkAttempt(ctx,correct) {
  const now = Date.now();
  const limit = await ctx.db.prepare('SELECT value,expires FROM access_data WHERE id=? AND expires>?').bind(ctx.ip,now).first();
  if (Number(limit?.value)>=5) return blocked(Math.ceil((limit.expires-now)/1000));
  if (correct) {
    await ctx.remove(ctx.ip);
    return null;
  }
  const row = await ctx.db.prepare(`INSERT INTO access_data VALUES (?, '1', ?)
    ON CONFLICT(id) DO UPDATE SET
    value=CASE WHEN expires<=? THEN '1' ELSE CAST(value AS INTEGER)+1 END,
    expires=excluded.expires WHERE expires<=? OR CAST(value AS INTEGER)<5
    RETURNING value`).bind(ctx.ip,now+loginWindow,now,now).first();
  if (!row || Number(row.value)>=5) return blocked(900);
  return loginPage(!!ctx.passkey,'로그인 정보를 확인하세요. 남은 시도 '+(5-Number(row.value))+'회',403);
}
async function passwordCheck(ctx,env,password) {
  return checkAttempt(ctx,typeof password==='string' && await hash(password)===await hash(env.SETUP_PASSWORD));
}
async function issueSession(ctx,method) {
  const token = random();
  await ctx.remove(ctx.session);
  await ctx.save(await ctx.key('session',token),{method},sessionLife);
  return redirect('/dashboard',{'Set-Cookie':sessionCookie(authCookie,token,86400)});
}
const url64 = buffer => base64(buffer).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function passkeyRequest(request,env,ctx) {
  if (!ctx.enabled || request.headers.get('Content-Type')!=='application/json') return deny();
  const {action,password,response} = await request.json();
  if (!['login','register','remove'].includes(action)) return deny();
  if (action!=='login' && !ctx.loggedIn) return deny();
  if (action==='login' && !ctx.passkey) return deny();
  if (action==='register' && ctx.passkey) return deny(409);
  if (!response) {
    if (action!=='login') {
      const error = await passwordCheck(ctx,env,password);
      if (error) return error;
    }
    if (action==='remove') {
      await ctx.remove(ctx.credential);
      return issueSession(ctx,'password');
    }
    const token = random();
    const challenge = url64(crypto.getRandomValues(new Uint8Array(32)));
    await ctx.save(await ctx.key('challenge',token),{challenge,action,session:ctx.session},120000);
    const options = {challenge,rpId:env.NVA_DOMAIN,timeout:90000,userVerification:'required'};
    if (action==='register') {
      options.rp = {id:env.NVA_DOMAIN,name:appearance.name??'내 차고'};
      options.user = {id:url64(crypto.getRandomValues(new Uint8Array(32))),name:'owner',displayName:'차량 관리자'};
      options.pubKeyCredParams = [{type:'public-key',alg:-7}];
      options.authenticatorSelection = {residentKey:'required',userVerification:'required'};
      options.attestation = 'none';
    } else options.allowCredentials = [{type:'public-key',id:ctx.passkey.id}];
    return Response.json(options,{headers:{...headers,'Set-Cookie':sessionCookie(passkeyCookie,token,120)}});
  }
  if (action==='remove') return deny();
  const row = await ctx.db.prepare('DELETE FROM access_data WHERE id=? AND expires>? RETURNING value')
    .bind(await ctx.key('challenge',readCookie(request,passkeyCookie)),Date.now()).first();
  if (!row) return deny();
  const saved = JSON.parse(row.value);
  if (saved.action!==action || saved.session!==ctx.session) return deny();
  const options = {response,expectedOrigin:'https://'+env.NVA_DOMAIN,expectedRPID:env.NVA_DOMAIN,
    expectedChallenge:saved.challenge,requireUserVerification:true};
  try {
    if (action==='register') {
      const result = await WebAuthn.verifyRegistrationResponse({...options,supportedAlgorithmIDs:[-7]});
      if (!result.verified) return deny();
      const {id,publicKey,counter} = result.registrationInfo.credential;
      const inserted = await ctx.db.prepare('INSERT OR IGNORE INTO access_data VALUES (?,?,?) RETURNING id')
        .bind(ctx.credential,JSON.stringify({id,publicKey:base64(publicKey),counter}),Number.MAX_SAFE_INTEGER).first();
      return inserted ? redirect('/settings') : deny(409);
    }
    const credential = {...ctx.passkey,publicKey:bytes(ctx.passkey.publicKey)};
    const result = await WebAuthn.verifyAuthenticationResponse({...options,credential});
    if (!result.verified || response.id!==ctx.passkey.id) return checkAttempt(ctx,false);
    const error = await checkAttempt(ctx,true);
    if (error) return error;
    const changed = await ctx.db.prepare('UPDATE access_data SET value=? WHERE id=? AND value=? RETURNING id')
      .bind(JSON.stringify({...ctx.passkey,counter:result.authenticationInfo.newCounter}),ctx.credential,JSON.stringify(ctx.passkey)).first();
    if (!changed) return deny();
    return issueSession(ctx,credential.id);
  } catch { return checkAttempt(ctx,false); }
}
async function browserAccess(request,env,path) {
  const ctx = await accessContext(request,env);
  const post = request.method==='POST';
  if (post && request.headers.get('Origin')!==new URL(request.url).origin) return deny();
  if (!post && request.method!=='GET') return deny(405);
  if (path==='/logout' && post) {
    await ctx.remove(ctx.session);
    return redirect('/login',{'Set-Cookie':sessionCookie(authCookie,'',0)});
  }
  if (path==='/login' && post) {
    const error = await passwordCheck(ctx,env,(await request.formData()).get('password'));
    return error || issueSession(ctx,'password');
  }
  if (path==='/passkey' && post) return passkeyRequest(request,env,ctx);
  if (!ctx.loggedIn) return post ? deny() : loginPage(!!ctx.passkey);
  if (path==='/settings') return settings(ctx);
  if (path==='/dashboard' || path==='/' || path==='/login') return showHistory(request,env);
  return deny();
}
