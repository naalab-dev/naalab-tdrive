import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {gzipSync} from 'node:zlib';
import {blake3} from './blake3.mjs';
import {ensureProject} from './cloudflare.mjs';

// Serialized into Cloudflare Code Mode. No host environment or credentials.
async function execute(config, account, stage, payload, ensure) {
  const started=Date.now();
  const check = (ok, reason) => { if (!ok) throw new Error(reason); };
  check(accountId===account,'account_mismatch');
  const base='https://api.cloudflare.com/client/v4';
  const prefix='/accounts/'+account;
  const path='/pages/projects/'+config.project;
  async function api(route,method='GET',body,missing=false,jwt) {
    const headers={};
    if (jwt) {
      check(/^\/pages\/assets\/(check-missing|upload|upsert-hashes)$/.test(route),'invalid_asset_path');
      headers.Authorization='Bearer '+jwt;
    }
    if (body && !(body instanceof FormData)) {
      headers['Content-Type']='application/json';
      body=JSON.stringify(body);
    }
    const res=await fetch(base+(jwt?'':prefix)+route,{method,headers,body,redirect:'manual'});
    check(res.type!=='opaqueredirect' && !(res.status>=300 && res.status<400),'unexpected_cloudflare_redirect');
    if (missing && res.status===404) return null;
    check(res.ok,'cloudflare_'+method+'_'+res.status);
    const data=await res.json();
    check(data.success===true,'cloudflare_api_failed');
    return data.result;
  }
  // Only a digest of the configuration leaves this execution. Redacted
  // secret values must never be compared, copied, or sent back to Pages.
  async function inspect(requireSetup,deployment) {
    const project=await api(path);
    const prod=project?.deployment_configs?.production;
    check(project?.name===config.project && project.subdomain===config.domain &&
      !project.source?.type && project.production_branch && prod?.d1_databases?.DB?.id,'production_binding_missing');
    const vars=prod.env_vars ?? {};
    if (requireSetup) {
      for (const key of ['NVA_CLIENT_ID','NVA_CLIENT_SECRET','SETUP_PASSWORD'])
        check(vars[key]?.type==='secret_text','missing_or_wrong_secret_type_'+key);
      check(vars.NVA_DOMAIN?.type==='plain_text' && vars.NVA_DOMAIN.value===config.domain,'production_domain_invalid');
      check(vars.NVA_REGION?.type==='plain_text' && ['na','eu'].includes(vars.NVA_REGION.value),'production_region_invalid');
    }
    const describe=bindings=>Object.keys(bindings).sort().map(name=>{
      const v=bindings[name];
      check(['secret_text','plain_text'].includes(v?.type),'unknown_binding_type');
      return v.type==='secret_text' ? [name,v.type] : [name,v.type,v.value];
    });
    const env=describe(vars);
    if (deployment && requireSetup) {
      check(deployment.env_vars && JSON.stringify(describe(deployment.env_vars))===JSON.stringify(env),
        'deployment_bindings_unverified');
      check(deployment.deployment_trigger.metadata.branch===project.production_branch,
        'deployment_branch_mismatch');
    }
    const stable=v=>Array.isArray(v)?v.map(stable):v && typeof v==='object'
      ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
    const settings={account,project:project.name,domain:project.subdomain,branch:project.production_branch,
      env,flags:[...(prod.compatibility_flags??[])].sort(),date:prod.compatibility_date,
      d1:prod.d1_databases,kv:prod.kv_namespaces,r2:prod.r2_buckets,services:prod.services,
      durable:prod.durable_object_namespaces,varsMode:prod.always_use_latest_compatibility_date,
      limits:prod.limits,placement:prod.placement,usage:prod.usage_model,ai:prod.ai_bindings,
      domains:requireSetup?[...(project.domains??[])].sort():undefined};
    const bytes=new TextEncoder().encode(JSON.stringify(stable(settings)));
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
    return {hash,branch:project.production_branch,active:project.canonical_deployment?.id};
  }
  // Reuse the same checks for inline completion and read-only recovery.
  async function inspectDeployment(id,expectedPlan) {
    const d=await api(path+'/deployments/'+id,'GET',undefined,true);
    if(!d)return {id,ready:false,status:'awaiting_deployment'};
    check(d.id===id && d.environment==='production','deployment_mismatch');
    const progress={id:d.id,stage:d.latest_stage?.name,status:d.latest_stage?.status,ready:false};
    if (progress.stage!=='deploy' || progress.status!=='success') return progress;
    const tag=/^NVA5-(new|update)-([a-f0-9]{32})-([a-f0-9]{64})$/.exec(d.deployment_trigger?.metadata?.commit_message??'');
    check(tag,'deployment_snapshot_missing');
    check(!expectedPlan || tag[2]===expectedPlan,'deployment_plan_mismatch');
    await ensure(config,api,false,check);
    const after=await inspect(tag[1]==='update',d);
    check(after.hash===tag[3],'production_settings_changed_after_deploy');
    if (after.active!==d.id) return {...progress,status:'awaiting_production'};
    return {...progress,ready:true,settings_verified:true,receipt:tag[2]+'.'+d.id};
  }
  async function waitForDeployment(id,expectedPlan) {
    // Leave time for postflight and returning the submitted ID to the VM.
    const deadline=Math.min(started+20000,Date.now()+12000);
    let progress={id,ready:false,status:'awaiting_deployment'};
    for(let attempt=0;attempt<7 && Date.now()<deadline;attempt++){
      if(attempt){
        if(typeof setTimeout!=='function' || Date.now()+1500>=deadline)break;
        await new Promise(resolve=>setTimeout(resolve,1500));
        if(Date.now()>=deadline)break;
      }
      progress=await inspectDeployment(id,expectedPlan);
      if(progress.ready || ['failure','canceled','cancelled'].includes(progress.status))break;
    }
    return progress;
  }
  if(stage==='status')return waitForDeployment(payload.id,payload.planId);
  check(stage==='deploy','unexpected_stage');
  const verified=await ensure(config,api,payload.create,check);
  check(verified.verified===true && verified.domain===config.domain && verified.database===config.database,'preflight_failed');
  const before=await inspect(!payload.create);
  check(!payload.create || !before.active,'existing_deployment_use_mcp_update');
  check(before.branch===verified.branch,'production_branch_changed');
  const {jwt}=await api(path+'/upload-token');
  check(jwt,'upload_auth_failed');
  const hashes=Object.values(payload.manifest);
  const assets=(name,body)=>api('/pages/assets/'+name,'POST',body,false,jwt);
  const missing=await assets('check-missing',{hashes});
  check(Array.isArray(missing) && missing.every(h=>hashes.includes(h)),'unexpected_hash');
  if (missing.length) await assets('upload',payload.files.filter(f=>missing.includes(f.key)));
  await assets('upsert-hashes',{hashes});
  const worker=new Blob([Uint8Array.from(atob(payload.worker),c=>c.charCodeAt(0))]);
  const js=await new Response(worker.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const inner=new FormData();
  inner.set('metadata',JSON.stringify({main_module:'worker.mjs'}));
  inner.set('worker.mjs',new Blob([js],{type:'application/javascript+module'}),'worker.mjs');
  const form=new FormData();
  form.set('manifest',JSON.stringify(payload.manifest));
  form.set('branch',verified.branch);
  form.set('_headers',new Blob([payload.headers],{type:'text/plain'}),'_headers');
  form.set('_worker.bundle',await new Response(inner).blob(),'_worker.bundle');
  const finalCheck=await inspect(!payload.create);
  check(before.hash===finalCheck.hash && before.active===finalCheck.active,'production_changed_before_submit');
  form.set('commit_message','NVA5-'+(payload.create?'new':'update')+'-'+payload.planId+'-'+before.hash);
  const result=await api(path+'/deployments','POST',form);
  check(result?.id && result.environment==='production','verify_deployment_in_dashboard');
  check(/^[0-9a-f-]{32,36}$/i.test(result.id),'invalid_deployment_id');
  const progress=await waitForDeployment(result.id,payload.planId);
  return {...verified,submitted:true,planId:payload.planId,...progress};
}
function input(account,config,stage,payload=null) {
  const args=[config,account,stage,payload].map(v=>JSON.stringify(v)).join(',');
  return {account_id:account,code:'async () => ('+execute.toString()+')('+args+','+ensureProject.toString()+')'};
}
export const status=(account,config,id,planId)=>input(account,config,'status',{id,planId});
export function plan(account,{upload_directory:dir,cloudflare},create,single=false) {
  const folder=mkdtempSync(join(dirname(dir),'mcp-input-'));
  const manifest={}, files=[];
  for (const [name,contentType] of Object.entries({
    'index.html':'text/html; charset=utf-8','callback.html':'text/html; charset=utf-8',
    'passkey.js':'application/javascript','.well-known/appspecific/com.tesla.3p.public-key.pem':'application/x-pem-file'
  })) {
    const value=readFileSync(join(dir,name)).toString('base64');
    const key=Buffer.from(blake3(Buffer.from(value+name.split('.').at(-1)))).toString('hex').slice(0,32);
    manifest['/'+name]=key;
    files.push({key,value,metadata:{contentType},base64:true});
  }
  const planId=randomBytes(16).toString('hex');
  const payload={manifest,files,create,planId,headers:readFileSync(join(dir,'_headers'),'utf8'),
    worker:gzipSync(readFileSync(join(dir,'_worker.js'))).toString('base64')};
  const file=join(folder,'1-deploy.json');
  const body=JSON.stringify(input(account,cloudflare,'deploy',payload));
  writeFileSync(file,body,{flag:'wx',mode:0o600});
  const maxCalls=create||single?1:2;
  const steps=[{stage:'deploy',tool:'execute',file,bytes:Buffer.byteLength(body)}];
  return {cloudflare,planId,account,create,maxCalls,upload_directory:dir,server:'https://mcp.cloudflare.com/mcp',steps,
    next:maxCalls===2?'Only if pending, wait 8s then run mcp-status once for this ID and plan. Never resubmit.':
      'One call allocated. If pending, save the ID and pause. Never resubmit.'};
}
