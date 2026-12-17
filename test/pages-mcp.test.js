import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,realpathSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {status} from '../scripts/pages-mcp.mjs';
import {runPlan} from '../scripts/mcp-run.mjs';
import {blake3} from '../scripts/blake3.mjs';

test('OAuth MCP creates, binds, publishes a Worker bundle and verifies production without a management token',async t=>{
  assert.equal(Buffer.from(blake3(new Uint8Array())).toString('hex').slice(0,32),'af1349b9f5f9a1a6a0404dea36dcc949');
  const root=mkdtempSync(join(realpathSync(tmpdir()),'nva-mcp-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const account='a'.repeat(32), id='b'.repeat(32);
  const cli=(verb,...extra)=>JSON.parse(execFileSync('sh',['scripts/muse-cli.sh','pages',verb,account,...extra],
    {env:{PATH:process.env.PATH,NVA_MUSE_DATA_ROOT:root}}));
  const plan=cli('mcp-new'), cfg=plan.cloudflare;
  let calls=0, pending=0, project,db,deployments=0,writes=0,tag,onSubmit,onUpload,deployedVars;
  const fake=async(url,{method,headers,body,redirect})=>{
    assert.equal(redirect,'manual');
    const path=new URL(url).pathname.split('/').at(-1);
    const ok=result=>Response.json({result,success:true});
    if (url.includes('/pages/assets/')) {
      assert.equal(headers.Authorization,'Bearer fixture');
      const data=JSON.parse(body);
      if (path==='check-missing') return ok(data.hashes);
      if (path==='upload') {
        assert.equal(data.length,4);
        assert.ok(data.every(a=>!Buffer.from(a.value,'base64').toString().includes('PRIVATE KEY')));
      }
      return ok(null);
    }
    assert.equal(headers.Authorization,undefined);
    assert.ok(url.includes('/accounts/'+account+'/'));
    if(path==='upload-token') { onUpload?.(); return ok({jwt:'fixture'}); }
    if(path==='deployments') {
      deployments++;
      tag=body.get('commit_message');
      assert.match(tag,/^NVA5-(new|update)-[a-f0-9]{32}-[a-f0-9]{64}$/);
      project.canonical_deployment={id};
      onSubmit?.();
      assert.equal(body.get('branch'),'main');
      assert.equal(Object.keys(JSON.parse(body.get('manifest'))).length,4);
      const inner=await new Response(body.get('_worker.bundle')).formData();
      assert.equal(await inner.get('worker.mjs').text(),readFileSync(join(plan.upload_directory,'_worker.js'),'utf8'));
      return ok({id,environment:'production'});
    }
    if(path===id && pending-->0) return ok({id,environment:'production',latest_stage:{name:'deploy',status:'active'}});
    if(path===id) return ok({id,env_vars:deployedVars??project.deployment_configs.production.env_vars,environment:'production',deployment_trigger:{metadata:{commit_message:tag,branch:'main'}},latest_stage:{name:'deploy',status:'success'}});
    if (method!=='GET') writes++;
    if(path==='database') {
      if(method==='GET') return ok(db?[db]:[]);
      db={...JSON.parse(body),uuid:'db-id'};return ok(db);
    }
    if(method==='POST') project={...JSON.parse(body),subdomain:cfg.domain,deployment_configs:{production:{}}};
    if(method==='PATCH') Object.assign(project,JSON.parse(body));
    return project?ok(project):new Response(null,{status:404});
  };
  const invoke=async raw=>{
    calls++;
    const args=JSON.parse(raw);
    assert.equal(args.account_id,account);
    const result=await new Function('accountId','fetch','setTimeout','return ('+args.code+')()')(account,fake,fn=>fn());
    assert.ok(!JSON.stringify(result).includes('fixture'));
    return result;
  };
  assert.equal(plan.steps.length,1);
  assert.equal(plan.maxCalls,1);
  pending=2;
  assert.equal((await runPlan(account,plan,invoke)).ready,true);
  assert.equal(calls,1);
  assert.equal(cli('mcp-update','--one-call').maxCalls,1);
  const update=cli('mcp-update');
  const before=writes;
  const prod=project.deployment_configs.production;
  const vars=prod.env_vars={
    NVA_DOMAIN:{type:'plain_text',value:cfg.domain},NVA_REGION:{type:'plain_text',value:'na'},
    NVA_CLIENT_ID:{type:'secret_text',value:'fixture-private'},NVA_CLIENT_SECRET:{type:'secret_text'},
    EXTRA:{type:'secret_text',value:null}
  };
  await assert.rejects(runPlan(account,update,invoke),/missing_or_wrong_secret_type_SETUP_PASSWORD/);
  vars.SETUP_PASSWORD={type:'plain_text',value:'fixture-private'};
  await assert.rejects(invoke(readFileSync(update.steps[0].file)),/missing_or_wrong_secret_type_SETUP_PASSWORD/);
  vars.SETUP_PASSWORD={type:'secret_text'};
  vars.NVA_REGION.value='kr';
  await assert.rejects(runPlan(account,update,invoke),/production_region_invalid/);
  vars.NVA_REGION.value='na';
  prod.compatibility_flags=['a','b'];
  onUpload=()=>prod.compatibility_flags.push('c');
  await assert.rejects(runPlan(account,update,invoke),/production_changed_before_submit/);
  assert.equal(deployments,1);
  onUpload=null;
  onSubmit=()=>{prod.compatibility_flags.reverse();vars.NVA_CLIENT_ID.value=null;};
  assert.equal(update.maxCalls,2);
  calls=0;
  pending=7;
  const good=await runPlan(account,update,invoke,async ms=>assert.equal(ms,8000));
  assert.equal(calls,2);
  assert.equal(good.calls,2);
  await assert.rejects(invoke(JSON.stringify(status(account,cfg,id,'f'.repeat(32)))),/deployment_plan_mismatch/);
  assert.equal(good.ready,true);
  assert.equal(good.settings_verified,true);
  assert.equal(good.receipt,update.planId+'.'+id);
  assert.equal(writes,before);
  assert.equal(writes,3);
  const manual=execFileSync('sh',['scripts/muse-cli.sh','pages','mcp-status',account,id],
    {env:{PATH:process.env.PATH,NVA_MUSE_DATA_ROOT:root}});
  assert.equal((await invoke(manual)).receipt,good.receipt);
  deployedVars={...vars};
  delete deployedVars.SETUP_PASSWORD;
  await assert.rejects(invoke(manual),/deployment_bindings_unverified/);
  deployedVars=null;
  await assert.rejects(runPlan(account,plan,invoke),/existing_deployment_use_mcp_update/);
  project.canonical_deployment.id='older';
  assert.equal((await invoke(manual)).ready,false);
  project.canonical_deployment.id=id;
  const original=tag;
  tag='';
  await assert.rejects(invoke(manual),/deployment_snapshot_missing/);
  tag=original;
  delete vars.EXTRA;
  await assert.rejects(invoke(manual),/production_settings_changed_after_deploy/);
  vars.EXTRA={type:'secret_text'};
  prod.compatibility_date='2025-09-23';
  await assert.rejects(invoke(manual),/production_settings_changed_after_deploy/);
  delete prod.compatibility_date;
  onSubmit=()=>{delete vars.NVA_CLIENT_SECRET;};
  await assert.rejects(runPlan(account,update,invoke),/missing_or_wrong_secret_type_NVA_CLIENT_SECRET/);
  onSubmit=null;
  vars.NVA_CLIENT_SECRET={type:'secret_text'};
  calls=0;
  pending=99;
  const delayed=await runPlan(account,update,invoke,async()=>{});
  assert.equal(delayed.ready,false);
  assert.equal(delayed.id,id);
  assert.equal(delayed.receipt,undefined);
  assert.equal(calls,2);
  assert.equal(deployments,4);
  const once=cli('mcp-update','--one-call');
  calls=0;
  const paused=await runPlan(account,once,invoke);
  assert.equal(paused.ready,false);
  assert.equal(calls,1);
  pending=0;
  assert.equal((await invoke(JSON.stringify(status(account,cfg,id,once.planId)))).receipt,once.planId+'.'+id);
  const ready={verified:true,domain:cfg.domain,database:cfg.database,submitted:true,id,planId:update.planId,ready:true,settings_verified:true};
  await assert.rejects(runPlan(account,update,async()=>ready),/production_receipt_required/);
  await assert.rejects(runPlan(account,update,async()=>({...ready,ready:false,status:'failure'})),/deployment_failed/);
  const immediate=await runPlan(account,update,async()=>({...ready,receipt:update.planId+'.'+id}));
  assert.equal(immediate.calls,1);
  let attempts=0;
  await assert.rejects(runPlan(account,update,async()=>++attempts===1?{...ready,ready:false}:
    {...ready,id:'c'.repeat(32),receipt:update.planId+'.'+id},async()=>{}),/mcp_status_mismatch/);
  assert.equal(attempts,2);
  attempts=0;
  const timeout=await runPlan(account,update,async()=>{
    if(++attempts===1)return {...ready,ready:false};
    throw Object.assign(new Error(),{code:'mcp_call_failed_check_dashboard'});
  },async()=>{});
  assert.equal(timeout.calls,2);
  assert.equal(timeout.id,id);
  assert.equal(timeout.ready,false);
  assert.equal(timeout.planId,update.planId);
  assert.equal(timeout.verification,'unconfirmed');
  project.deployment_configs.production.d1_databases.DB.id='wrong';
  await assert.rejects(runPlan(account,update,invoke),/existing_db_binding_conflict/);
  assert.equal(deployments,5);
  assert.equal(writes,before);
});
