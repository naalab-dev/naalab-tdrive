import {createHash,randomBytes,createPrivateKey,hkdfSync} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {constants,openSync,closeSync,fstatSync,mkdirSync,rmdirSync,existsSync, lstatSync, readFileSync, writeFileSync, renameSync, realpathSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {AgentError,check} from './common.js';
import {openSealed} from './store.js';

const marker='vault-state.json';
const slot='NVA_VAULT_KEY';
const bridge=fileURLToPath(new URL('../scripts/secret-service.py',import.meta.url));
const fingerprint=key=>createHash('sha256').update('NAALab Drive vault v1\0').update(key).digest('hex');

function provider() {
  if (process.env.NVA_MUSE_SECRET_STORE) {
    const cmd=process.env.NVA_MUSE_SECRET_STORE;
    check(isAbsolute(cmd),'invalid_secret_store_adapter');
    return {name:'host',cmd,args:[]};
  }
  if (process.env.NVA_MUSE_SECRET_CREATE) {
    const cmd=process.env.NVA_MUSE_SECRET_CREATE;
    check(isAbsolute(cmd),'invalid_secret_store_adapter');
    return {name:'inject-next',cmd,args:[]};
  }
  if (process.platform==='linux' && process.env.DBUS_SESSION_BUS_ADDRESS && existsSync('/usr/bin/python3'))
    return {name:'secret-service',cmd:'/usr/bin/python3',args:['-I',bridge]};
  return null;
}

// Private pipes only. Neither stdout nor stderr from a host provider is relayed.
function invoke(service,op,scope,input) {
  const env={};
  for (const k of ['PATH','HOME','XDG_RUNTIME_DIR','XDG_DATA_HOME','DBUS_SESSION_BUS_ADDRESS','LANG']) {
    if (process.env[k]) env[k]=process.env[k];
  }
  let result;
  try {
    result=spawnSync(service.cmd,[...service.args,op,slot,scope],{
      input,env,stdio:['pipe','ignore','ignore','pipe'],timeout:10000,maxBuffer:4096,windowsHide:true
    });
  } finally { input?.fill(0); }
  if (result.error || result.signal) throw new AgentError('secret_store_unavailable');
  if (op==='get' && result.status===3) return null;
  if (op==='create' && result.status===5) return 'exists';
  check(result.status===0,'secret_store_unavailable');
  if (op==='create') return 'created';
  try { return result.output[3].toString('utf8'); } finally { result.output[3].fill(0); }
}
function validate(key) {
  check(typeof key==='string' && /^[A-Za-z0-9+/]{43}=$/.test(key) &&
    Buffer.from(key,'base64').toString('base64')===key,'invalid_vault_key');
}
function verifyDatabase(path,key) {
  check(lstatSync(path).isFile() && realpathSync(path)===path,'unsafe_live_database');
  const db=new DatabaseSync(path,{readOnly:true});
  try {
    const sentinel=db.prepare("SELECT value FROM secrets WHERE key='sentinel'").get();
    const bytes=Buffer.from(key,'base64');
    try {
      check(sentinel && openSealed(bytes,'sentinel',sentinel.value)?.ok===true,'vault_unlock_failed');
    } finally { bytes.fill(0); }
  } finally {db.close();}
}
function stateAt(root) {
  check(isAbsolute(root) && realpathSync(root)===root,'unsafe_directory');
  const st=lstatSync(root);
  check(st.isDirectory() && st.uid===process.getuid() && !(st.mode&0o077),'unsafe_directory');
  const file=join(root,marker);
  let state;
  if (existsSync(file)) {
    check(lstatSync(file).isFile(),'invalid_vault_state');
    state=JSON.parse(readFileSync(file,'utf8'));
    check(/^[a-f0-9]{32}$/.test(state?.scope) &&
      (state.pending===true || /^[a-f0-9]{64}$/.test(state.fingerprint)),'invalid_vault_state');
  }
  return {file,state,db:join(root,'live','agent.sqlite')};
}
function commitState(file,record) {
  const temp=file+'.'+randomBytes(8).toString('hex');
  writeFileSync(temp,JSON.stringify(record),{flag:'wx',mode:0o600});
  renameSync(temp,file);
}
const vmBackend='vm-signing-v1';
function deriveVmKey(root,scope) {
  let fd,pem,scalar,derived;
  try {
    fd=openSync(join(root,'mobile-signing.pem'),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    const st=fstatSync(fd);
    check(st.isFile() && st.nlink===1 && st.uid===process.getuid() && !(st.mode&0o077) &&
      st.size<=8192,'private_key_permissions');
    pem=readFileSync(fd);
    const key=createPrivateKey(pem);
    check(key.asymmetricKeyType==='ec' && key.asymmetricKeyDetails.namedCurve==='prime256v1','wrong_private_key_curve');
    // Canonical P-256 scalar keeps PEM re-encoding independent of derivation.
    scalar=Buffer.from(key.export({format:'jwk'}).d,'base64url');
    check(scalar.length===32,'invalid_vm_signing_key');
    derived=Buffer.from(hkdfSync('sha256',scalar,Buffer.from(scope,'hex'),'NAALab Drive/vault/mobile-signing/v1',32));
    return derived.toString('base64');
  } catch (e) {
    if(e instanceof AgentError) throw e;
    throw new AgentError('vm_signing_key_unavailable');
  } finally {
    pem?.fill(0);scalar?.fill(0);derived?.fill(0);
    if(fd!==undefined) closeSync(fd);
  }
}
function resolveKey(root,init=false,create=false,vm=false) {
  const {file,state,db}=stateAt(root);
  const hasDb=existsSync(db);
  const canCreate=create && !hasDb && !existsSync(join(root,'live'));
  check(!state?.backend || state.backend===vmBackend,'invalid_vault_state');
  if (state?.backend===vmBackend || vm) {
    const pinned=state?.backend===vmBackend;
    if (pinned) check(state.fingerprint && !state.pending && !state.awaiting,'invalid_vault_state');
    else {
      check(init && canCreate && (!state || (state.pending===true && !state.fingerprint && !state.awaiting)),
        'original_vault_key_required');
      check(process.env.NVA_VAULT_KEY===undefined && !process.env.NVA_MUSE_SECRET_STORE &&
        !process.env.NVA_MUSE_SECRET_CREATE,'host_vault_configured');
    }
    const scope=state?.scope ?? randomBytes(16).toString('hex');
    const key=deriveVmKey(root,scope);
    const hash=fingerprint(key);
    if (pinned) check(hash===state.fingerprint,'vault_unlock_failed');
    if (process.env.NVA_VAULT_KEY!==undefined) check(process.env.NVA_VAULT_KEY===key,'vault_unlock_failed');
    if (hasDb && init) verifyDatabase(db,key);
    if (!pinned) commitState(file,{scope,backend:vmBackend,fingerprint:hash});
    return {key,backend:vmBackend,created:!pinned};
  }
  const fresh=canCreate && !state;
  let record=state;
  if (fresh) {
    record={scope:randomBytes(16).toString('hex'),pending:true};
    writeFileSync(file,JSON.stringify(record),{flag:'wx',mode:0o600});
  }
  let key=process.env.NVA_VAULT_KEY, backend='host-injection', created=false;
  if (key===undefined) {
    check(!record?.awaiting,'awaiting_host_injection');
    const service=provider();
    check(service,'secret_store_unavailable');
    backend=service.name;
    check(record,'original_vault_key_required');
    if (service.name==='inject-next') {
      check(canCreate && record.pending,'original_vault_key_required');
      const candidate=randomBytes(32).toString('base64');
      const outcome=invoke(service,'create',record.scope,Buffer.from(candidate));
      const next=outcome==='created'?{scope:record.scope,fingerprint:fingerprint(candidate)}:record;
      commitState(file,{...next,awaiting:true});
      throw new AgentError('awaiting_host_injection');
    }
    key=invoke(service,'get',record.scope);
    if (key===null && canCreate && record.pending) {
      const candidate=randomBytes(32).toString('base64');
      created=invoke(service,'create',record.scope,Buffer.from(candidate))==='created';
      if (created) commitState(file,{scope:record.scope,fingerprint:fingerprint(candidate)});
      key=invoke(service,'get',record.scope);
      check(!created || key===candidate,'secret_store_readback_failed');
    }
    check(key!==null,'original_vault_key_required');
  }
  validate(key);
  const hash=fingerprint(key);
  if (record?.fingerprint) check(record.fingerprint===hash,'vault_unlock_failed');
  if (hasDb && (init || !record?.fingerprint)) verifyDatabase(db,key);
  if (init && (!record?.fingerprint || record.awaiting)) {
    commitState(file,{scope:record?.scope||randomBytes(16).toString('hex'),fingerprint:hash});
  }
  return {key,backend,created};
}
export function vaultStatus(root,init=false,create=init,vm=false) {
  try {
    // Serialize first setup with host provisioning so neither can replace a pinned key.
    const lock=join(root,'.vault-init.lock');
    if (init) {
      stateAt(root);
      try { mkdirSync(lock,{mode:0o700}); } catch { throw new AgentError('vault_init_locked'); }
    }
    try {
      const {backend,created}=resolveKey(root,init,create,vm);
      return {ready:true,backend,created};
    } finally { if (init) rmdirSync(lock); }
  } catch(error) {
    const code=error instanceof AgentError?error.code:'vault_validation_failed';
    return {ready:false,created:false,error:code};
  }
}
// Only callers that observed a pristine data directory before Pages preparation
// may request the default. Never infer a new install from a missing vault key.
export function installVault(root,create=false) {
  const derive=create && process.env.NVA_VAULT_KEY===undefined &&
    !process.env.NVA_MUSE_SECRET_STORE && !process.env.NVA_MUSE_SECRET_CREATE;
  const result=vaultStatus(root,true,create,derive);
  if (derive) check(result.ready,result.error);
  if (!result.ready) {
    const {state,db}=stateAt(root);
    if (state?.awaiting && !existsSync(db) && result.error==='awaiting_host_injection') return result;
    check(!state?.fingerprint && !existsSync(db) &&
      ['secret_store_unavailable','original_vault_key_required'].includes(result.error),result.error);
  }
  return result;
}
export function liveVaultKey(root) {
  return resolveKey(root).key;
}
