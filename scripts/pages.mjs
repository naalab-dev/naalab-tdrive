import {custom,customizeScreen,setName} from './custom.mjs';
import { localizedPasskey, localizedWorker } from './localize.mjs';
import { generateKeyPairSync, createPrivateKey, createPublicKey } from 'node:crypto';
import { installVault } from '../lib/vault.js';
import { readdirSync, constants, openSync, fstatSync, closeSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, rmdirSync, mkdtempSync, linkSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { AgentError, failure } from '../lib/common.js';
import { provision } from './cloudflare.mjs';
import { adopt, installationResources, savedResources } from './resources.mjs';
import { bases } from '../lib/auth.js';

const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const [action, domain, ...extra] = process.argv.slice(2);
const root = process.env.NVA_MUSE_DATA_ROOT;
const keyPath = join(root, 'vehicle-signing.pem');
const resource = '.well-known/appspecific/com.tesla.3p.public-key.pem';
function requireValue(ok, msg) { if (!ok) throw new AgentError(msg); }

function localPublicKey(path = keyPath) {
  const fd = openSync(path, constants.O_NOFOLLOW | constants.O_RDONLY);
  try {
    const stat = fstatSync(fd);
    requireValue(stat.isFile() && stat.uid === process.getuid() && !(stat.mode & 0o077), 'private_key_permissions');
    const key = createPrivateKey(readFileSync(fd));
    requireValue(key.asymmetricKeyDetails?.namedCurve === 'prime256v1', 'wrong_private_key_curve');
    return createPublicKey(key);
  } finally { closeSync(fd); }
}

function ensureKey(path) {
  // Publish a complete key atomically. A concurrent prepare reuses the winning key.
  try { localPublicKey(path); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const temp = mkdtempSync(join(root, 'key-init-'));
    const file = join(temp, 'key.pem');
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    writeFileSync(file, privateKey.export({ format: 'pem', type: 'sec1' }), { flag: 'wx', mode: 0o600 });
    try { linkSync(file, path); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    finally { unlinkSync(file); rmdirSync(temp); }
  }
  return localPublicKey(path);
}

function prepare(mobile, update = false) {
  const profile=mobile?custom(root):null;
  const cloudflare = update ? savedResources() : installationResources();
  if (update) {
    requireValue(cloudflare, 'existing_cloudflare_settings_required');
    localPublicKey();
    localPublicKey(join(root,'mobile-signing.pem'));
  }
  const key = ensureKey(keyPath);
  const dir = mkdtempSync(join(root, 'pages-upload-'));
  mkdirSync(join(dir, '.well-known/appspecific'), { recursive: true });
  writeFileSync(join(dir, resource), key.export({ format: 'pem', type: 'spki' }));
  for (const file of ['index.html', 'callback.html', '_headers']) {
    const source=new URL('../templates/pages/'+file,import.meta.url);
    if(file==='_headers') copyFileSync(source,join(dir,file));
    else writeFileSync(join(dir,file),readFileSync(source,'utf8').replaceAll('GARAGE_NAME',()=>profile?.settings.name??'내 차고'));
  }
  if (mobile) {
    const verifier = ensureKey(join(root, 'mobile-signing.pem'));
    const encode = value => value.export({ type:'spki', format:'der' }).toString('base64');
    const screen = readFileSync(new URL('../templates/mobile/screen.html',import.meta.url),'utf8');
    const home = customizeScreen(screen,profile).replace('{{TITLE}}','뮤즈에서 연결을 시작하세요')
      .replace('{{BODY}}','<p>내 뮤즈 대화에서 아래 문구를 보내고 새로 받은 링크를 휴대폰으로 열어 주세요.</p><blockquote>Tesla 연결 링크 만들어 줘</blockquote><small>링크는 10분 동안 사용할 수 있습니다.</small><a href="/dashboard">차량 기록 보기</a>');
    writeFileSync(join(dir,'index.html'),home);
    writeFileSync(join(dir,'_headers'),readFileSync(new URL('../templates/pages/_headers',import.meta.url),'utf8')
      .replace("default-src 'none';", "default-src 'none'; style-src 'unsafe-inline';"));
    writeFileSync(join(dir,'passkey.js'),localizedPasskey(readFileSync(new URL('../templates/mobile/passkey.js',import.meta.url),'utf8')));
    const worker = readFileSync(new URL('../templates/mobile/worker.js',import.meta.url),'utf8')
      .replace('INSTALL_VERSION',version).replace('INSTALL_PUBLIC_KEY',encode(verifier)).replace('INSTALL_VEHICLE_KEY',encode(key));
    const specs = readFileSync(new URL('../lib/specs.js',import.meta.url),'utf8');
    const battery = readFileSync(new URL('../lib/battery.js',import.meta.url),'utf8');
    const access = readFileSync(new URL('../templates/mobile/access.js',import.meta.url),'utf8');
    const library = readFileSync(new URL('../templates/mobile/webauthn.txt',import.meta.url),'utf8');
    const presentation='const appearance='+JSON.stringify({name:profile.settings.name,revision:profile.revision,layout:profile.settings.layout,charts:profile.settings.charts,logo:profile.settings.logo})+';';
    writeFileSync(join(dir,'_worker.js'),[library,battery,specs,presentation,localizedWorker(worker,access,screen,s=>customizeScreen(s,profile))].join('\n'),{flag:'wx'});
  }
  return { upload_directory: dir, signing_key_file: keyPath, cloudflare, needs_adoption: !cloudflare };
}

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) });
  } catch (error) {
    const code=error.cause?.code || '';
    if(error.name==='TimeoutError' || code==='UND_ERR_CONNECT_TIMEOUT')throw new AgentError('pages_request_timeout');
    if(/CERT|TLS|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code))throw new AgentError('pages_tls_failed');
    if(/proxy/i.test(error.cause?.message || ''))throw new AgentError('pages_proxy_failed');
    throw new AgentError('pages_network_failed');
  }
  requireValue(res.ok, new URL(url).hostname + ' HTTP ' + res.status);
  return res;
}

async function verifyLogin(domain) {
  requireValue(/^[a-z0-9][a-z0-9-]*\.pages\.dev$/.test(domain),'expected_production_pages_dev_hostname');
  const res=await request('https://'+domain+'/dashboard',{headers:{'Cache-Control':'no-cache'}});
  const html=await res.text();
  const profile=custom(root);
  if(profile.enabled) requireValue(res.headers.get('X-NAALab-Custom')===profile.revision,'production_custom_mismatch');
  requireValue(res.status===200 && html.includes('action="/login"') && html.includes('type="password"'),
    'production_login_unavailable');
}
async function run() {
  if(action==='custom-name'){
    requireValue(domain && !extra.length && savedResources(),'expected_display_name_and_existing_site');
    const {file,enabled,revision}=setName(root,domain);
    return {file,enabled,revision};
  }
  if(['custom-init','custom-check'].includes(action)){
    requireValue(!domain && !extra.length && savedResources(),'existing_cloudflare_settings_required');
    const {file,enabled,revision}=custom(root,action==='custom-init');
    return {file,enabled,revision};
  }
  // ZIP entry points bypass manage.mjs. Inspect before installationResources()
  // writes cloudflare.json, and keep vault initialization outside the upload.
  const fresh=['mobile','mcp-new'].includes(action) && !process.env.NVA_MANAGED_PREPARATION &&
    !process.env.NVA_INJECTED_VAULT_PRESENT && process.env.NVA_VAULT_KEY===undefined &&
    readdirSync(root).every(name=>name==='demo');
  const prepareMobile=update=>{
    const build=prepare(true,update);
    if (fresh) build.vault=installVault(root,true);
    return build;
  };
  if (['mcp-new','mcp-update','mcp-status'].includes(action)) {
    requireValue(/^[a-f0-9]{32}$/i.test(domain ?? ''),'invalid_account_id');
    const {plan,status} = await import('./pages-mcp.mjs');
    if (action==='mcp-status') {
      requireValue((extra.length===1 || (extra.length===2 && /^[a-f0-9]{32}$/.test(extra[1]))) && /^[0-9a-f-]{32,36}$/i.test(extra[0]) && savedResources(),'invalid_deployment');
      return status(domain,savedResources(),extra[0],extra[1]);
    }
    requireValue(new Set(extra).size===extra.length && extra.every(v=>['--run','--one-call'].includes(v)),'unexpected_arguments');
    const create = action==='mcp-new';
    if (create) requireValue(installationResources()?.generated,'new_installation_required');
    const prepared=plan(domain,prepareMobile(!create),create,extra.includes('--one-call'));
    if (!extra.includes('--run')) return prepared;
    const {runPlan}=await import('./mcp-run.mjs');
    const result=await runPlan(domain,prepared);
    if (!create && result.ready && !process.env.NVA_MANAGED_PREPARATION) {
      await verifyLogin(prepared.cloudflare.domain);
      result.login_verified=true;
    }
    return {...result,planId:prepared.planId};
  }
  if (action === 'adopt') {
    requireValue(extra.length===1 || extra.length===2,'expected_project_database_optional_host');
    return adopt(domain,...extra);
  }
  if (action === 'provision' && !domain) {
    const config = savedResources();
    requireValue(config, 'run_pages_mobile_first');
    localPublicKey();
    localPublicKey(join(root,'mobile-signing.pem'));
    return provision(config);
  }
  if (action === 'names' && !domain) {
    const cloudflare = savedResources();
    return {cloudflare, needs_adoption: !cloudflare};
  }
  if (action === 'update' && !domain) return prepare(true,true);
  requireValue(!extra.length, 'unexpected_arguments');
  if (action === 'prepare' && !domain) return prepare(false);
  if (action === 'mobile' && !domain) return prepareMobile(false);
  requireValue(['check-update','check-release','check-site','register','verify'].includes(action), 'unknown_pages_action');
  requireValue(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev$/.test(domain ?? ''), 'expected_production_pages_dev_hostname');
  const local = localPublicKey();
  const site = await request('https://' + domain + '/' + resource);
  const pem = await site.text();
  requireValue(pem.trimStart().startsWith('-----BEGIN PUBLIC KEY-----') && local.equals(createPublicKey(pem)), 'published_key_mismatch');
  if (action==='check-release' || action==='check-update') {
    requireValue(site.headers.get('X-NAALab-Release')===version,'production_version_mismatch');
    const profile=custom(root);
    if(profile.enabled) requireValue(site.headers.get('X-NAALab-Custom')===profile.revision,'production_custom_mismatch');
    if (action==='check-update') await verifyLogin(domain);
    return {domain,version,custom_revision:profile.revision,published_key_matches:true,login_verified:action==='check-update'};
  }
  if (action === 'check-site') return { domain, published_key_matches: true };
  const { NVA_CLIENT_ID: client_id, NVA_CLIENT_SECRET: client_secret, NVA_REGION: region } = process.env;
  requireValue(client_id && client_secret && Object.hasOwn(bases, region), 'configure_app_credentials_and_region');
  requireValue(process.env.NVA_REDIRECT_URI === 'https://' + domain + '/callback', 'redirect_domain_mismatch');
  const audience = bases[region];
  const token = await (await request('https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/token', {
    method: 'POST', body: new URLSearchParams({ client_id, client_secret, audience, grant_type: 'client_credentials', scope: 'openid vehicle_device_data' })
  })).json();
  requireValue(typeof token.access_token === 'string' && token.access_token.length, 'missing_partner_token');
  const headers = { Authorization: 'Bearer ' + token.access_token };
  const base = audience + '/api/1/partner_accounts';
  if (action === 'register') await request(base, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ domain })
  });
  const data = await (await request(base + '/public_key?domain=' + domain, { headers })).json();
  const registered = data?.response?.public_key;
  const { x, y } = local.export({ format: 'jwk' });
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(x,'base64url'), Buffer.from(y,'base64url')]);
  const matches = typeof registered === 'string' && (registered.startsWith('-----BEGIN PUBLIC KEY-----')
    ? local.equals(createPublicKey(registered)) : raw.toString('hex') === registered.toLowerCase());
  requireValue(matches, 'registered_key_mismatch_or_unrecognized_format');
  return { domain, region, published_key_matches: true, registered_key_matches: true };
}
try { console.log(JSON.stringify(await run())); } catch (e) {
  // Remote bodies and credential-bearing request options never enter CLI diagnostics.
  console.error(JSON.stringify(failure(e))); process.exitCode = 1;
}
