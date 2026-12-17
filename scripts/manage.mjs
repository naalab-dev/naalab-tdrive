import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { join, resolve, dirname, basename, isAbsolute } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { mkdirSync, existsSync, lstatSync, readFileSync, writeFileSync, mkdtempSync,
  renameSync, symlinkSync, realpathSync, rmSync, copyFileSync, unlinkSync, chmodSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { check, AgentError, failure } from '../lib/common.js';
import { installVault } from '../lib/vault.js';
import { versionAt, compareVersions, releaseFiles } from './release.mjs';

process.umask(0o077);
const source=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const env=process.env;
const home=env.XDG_DATA_HOME || join(homedir(),'.local','share');
const legacy=join(home,'naalab-drive');
const root=env.NVA_INSTALL_ROOT || (existsSync(join(legacy,'install.json')) ? legacy : join(home,'naalab-tdrive'));
const current=join(root,'current'), settings=join(root,'install.json'), pending=join(root,'pending.json');
const minimal={PATH:env.PATH,HOME:env.HOME,LANG:'C',GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:'https:file'};
function run(cwd,cmd,args,extra={},reason='command_failed') {
  try {return execFileSync(cmd,args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe'],
    env:{...minimal,...extra},timeout:180000,maxBuffer:4*1024*1024}).trim();}
  catch (error) {
    // Never pass through raw stderr, URLs, proxy credentials or response bodies.
    if(reason==='production_check_failed'){
      try {
        const code=JSON.parse(error.stderr).error;
        if(['pages_network_failed','pages_tls_failed','pages_request_timeout','pages_proxy_failed'].includes(code))
          reason=code;
      } catch {}
    }
    throw new AgentError(reason);
  }
}
const git=(cwd,...args)=>run(cwd,'git',['-c','core.hooksPath=/dev/null',...args],{},'git_fetch_failed');
function privateDir(dir) {
  check(isAbsolute(dir) && resolve(dir)===dir && dir!=='/' && !/[\r\n]/.test(dir),'absolute_private_directory_required');
  mkdirSync(dir,{recursive:true,mode:0o700});
  const st=lstatSync(dir);
  check(st.isDirectory() && st.uid===process.getuid() && !(st.mode&0o077) && realpathSync(dir)===dir,'unsafe_directory');
}
function read(path) {
  if (!existsSync(path)) return null;
  check(lstatSync(path).isFile(),'invalid_install_state');
  return JSON.parse(readFileSync(path,'utf8'));
}
function save(path,data) {
  const tmp=path+'.'+randomUUID();
  writeFileSync(tmp,JSON.stringify(data)+'\n',{flag:'wx',mode:0o600});
  renameSync(tmp,path);
}
function origin() {
  if (!existsSync(join(source,'.git'))) return null;
  try {return git(source,'remote','get-url','origin');} catch {return null;}
}
function repository(value) {
  if (!value) return null;
  if (isAbsolute(value)) return realpathSync(value);
  check(/^https:\/\/[a-zA-Z0-9.-]+(?:\/[a-zA-Z0-9_.-]+)+\/?$/.test(value),'use_clean_https_git_url');
  return value.replace(/\/$/,'').replace(/\.git$/,'');
}
function fetchSource(repo,temp) {
  if (!repo) return {path:source,tag:null,commit:null};
  const tags=git(source,'ls-remote','--tags','--refs',repo).split('\n')
    .map(row=>row.split('refs/tags/v')[1]).filter(v=>v && /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.test(v))
    .sort(compareVersions);
  const version=tags.at(-1), tag=version?'v'+version:null;
  const path=join(temp,'checkout');
  git(temp,'clone','--no-local','--no-tags','--depth=1',...(tag?['--branch',tag]:[]),'--',repo,path);
  const commit=git(path,'rev-parse','HEAD');
  if (tag) {
    check(versionAt(path)===version,'tag_version_mismatch');
    const refs=git(path,'ls-remote',repo,'refs/tags/'+tag,'refs/tags/'+tag+'^{}').split('\n');
    check(refs.some(row=>row.startsWith(commit+'\t')),'tag_commit_mismatch');
  }
  return {path,tag,commit};
}
function release(id) {
  check(/^build-[a-zA-Z0-9]+$/.test(id),'invalid_release_id');
  const path=join(root,'releases',id);
  check(realpathSync(path)===path,'unsafe_release_path');
  return path;
}
function active() {
  if (!existsSync(current)) return null;
  check(lstatSync(current).isSymbolicLink(),'invalid_current');
  const path=realpathSync(current),id=basename(path);
  check(path===release(id),'invalid_current');
  return {id,version:versionAt(path),...read(join(path,'.build.json'))};
}
function health(path,temp) {
  run(path,process.execPath,['bin/nva.js','doctor'],{},'doctor_failed');
  const demo=mkdtempSync(join(temp,'probe-'));
  const result=JSON.parse(run(path,process.execPath,['bin/nva.js','--demo','--data-dir',demo,'vehicles'],{},'demo_failed'));
  check(result.vehicles?.length,'demo_failed');
  for (const script of ['scripts/pages.mjs','scripts/manage.mjs','scripts/mcp-run.mjs'])
    run(path,process.execPath,['--check',script],{},'invalid_release_script');
}
function stage(candidate,old,temp) {
  const path=mkdtempSync(join(root,'releases','build-'));
  const version=versionAt(candidate.path);
  for (const file of releaseFiles(candidate.path)) {
    const target=join(path,file);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(join(candidate.path,file),target);
    if (file.endsWith('.sh') || file==='bin/nva.js') chmodSync(target,0o700);
  }
  const info={id:basename(path),version,commit:candidate.commit,tag:candidate.tag,previous:old?.id || null};
  save(join(path,'.build.json'),info);
  health(path,temp);
  return info;
}
function switchTo(id) {
  const next=join(root,'.current-'+randomUUID());
  symlinkSync(release(id),next,'dir');
  renameSync(next,current);
}
function activate(info,old,temp) {
  switchTo(info.id);
  try {health(current,temp);}
  catch(error) {
    if (old) switchTo(old.id); else unlinkSync(current);
    throw error;
  }
}
function pages(path,config,args,reason) {
  const extra={NVA_MUSE_DATA_ROOT:config.data,NVA_MANAGED_PREPARATION:'1'};
  if (env.NVA_CF_MCP_EXECUTE && args.includes('--run')) extra.NVA_CF_MCP_EXECUTE=env.NVA_CF_MCP_EXECUTE;
  // Also applies to --finish on a pending release whose launcher predates proxy support.
  if (['check-release','check-update'].includes(args[0]) || args.includes('--run')) {
    for (const key of ['HTTP_PROXY','HTTPS_PROXY','NO_PROXY','http_proxy','https_proxy','no_proxy',
      'NODE_EXTRA_CA_CERTS','NODE_USE_SYSTEM_CA']) {
      if (env[key]) extra[key]=env[key];
    }
    if(extra.HTTPS_PROXY || extra.https_proxy || extra.HTTP_PROXY || extra.http_proxy){
      check(process.allowedNodeEnvironmentFlags.has('--use-env-proxy'),'proxy_requires_node_24_5_or_newer');
      extra.NODE_USE_ENV_PROXY='1';
    }
  }
  return JSON.parse(run(path,'sh',['scripts/muse-cli.sh','pages',...args],extra,reason));
}
function install(temp) {
  const [action,...argv]=process.argv.slice(2);
  const {values:opt,positionals}=parseArgs({args:argv,allowPositionals:true,options:{
    restore:{type:'boolean'},check:{type:'boolean'},rollback:{type:'boolean'},account:{type:'string'},deploy:{type:'boolean'},
    receipt:{type:'string'},finish:{type:'boolean'},cancel:{type:'boolean'},local:{type:'boolean'}
  }});
  check(['install','update'].includes(action) && positionals.length<=1 &&
    [opt.restore,opt.check,opt.rollback,opt.finish,opt.cancel].filter(Boolean).length<=1 &&
    !(opt.local && (opt.account||opt.deploy||opt.finish||opt.restore)),'invalid_options');
  const old=active(), saved=read(settings), staged=read(pending);
  if (old && saved) check(existsSync(saved.data),'restore_original_data_directory');
  check(!old || saved,'missing_install_settings');
  if (opt.cancel) {
    check(staged,'no_pending_release');
    unlinkSync(pending);
    return {state:'staging_cancelled',installed:old?.version||null,verify_remote_deployment:true};
  }
  const data=env.NVA_MUSE_DATA_ROOT || saved?.data || join(root,'data');
  check(!saved || saved.data===data,'data_directory_mismatch');
  const repo=repository(positionals[0] || origin() || saved?.repo);
  check(!saved?.repo || saved.repo===repo,'repository_mismatch');
  const account=opt.account || saved?.account || env.CLOUDFLARE_ACCOUNT_ID;
  check(!account || /^[a-f0-9]{32}$/i.test(account),'invalid_account_id');
  check(!saved?.account || saved.account===account,'account_mismatch');
  if (!opt.check && !opt.rollback && !opt.finish && (!account || opt.local)) {
    return {state:'cloudflare_required',installed:old?.version??null,activated:false,
      next:'Connect Cloudflare Pages and D1 via OAuth MCP. Use sh install.sh --account ACCOUNT_ID. Never request an API token.'};
  }
  const cli=join(current,'scripts/muse-cli.sh');
  const config={repo,data,account:account||null,provision:saved?.provision??true,setupPending:saved?.setupPending??false};
  let vault;
  const describe=(state,info)=>({state,vault,version:info.version,previous:old?.version||null,cli,data,
    deployment:config.provision?'mcp-new':'mcp-update'});
  const finish=(info,domain,planId,receipt)=>{
    check(/^[a-f0-9]{32}$/.test(planId||'') && typeof receipt==='string' &&
      receipt.startsWith(planId+'.') && /^[a-f0-9-]{32,36}$/i.test(receipt.slice(33)),
      'verified_mcp_status_receipt_required');
    const path=release(info.id);
    health(path,temp);
    vault=installVault(data);
    const verified=pages(path,config,[config.provision?'check-release':'check-update',domain],'production_check_failed');
    check(verified.published_key_matches && verified.version===info.version,'production_version_mismatch');
    activate(info,old,temp);
    config.setupPending=config.provision;
    config.provision=false;
    save(settings,config);
    if (existsSync(pending)) unlinkSync(pending);
    return {...describe('deployed',info),domain,verified:true,settings_verified:true,login_verified:verified.login_verified};
  };
  if (opt.finish) {
    check(staged && staged.previous===(old?.id||null),'no_matching_pending_release');
    if(staged.plan?.plan?.submitted)check(opt.receipt===staged.plan.plan.planId+'.'+staged.plan.plan.id,'verified_mcp_status_receipt_required');
    return finish(staged.info,staged.domain,staged.plan?.plan?.planId??staged.planId,opt.receipt);
  }
  if (staged && !opt.check) {
    if (!opt.cancel && !opt.rollback && !opt.restore && staged.plan) return staged.plan;
    throw new AgentError('deployment_pending_use_finish_or_cancel');
  }
  let info;
  if (opt.restore) {
    check(old && account && !config.provision,'existing_deployment_required');
    info=old;
  } else if (opt.rollback) {
    check(old?.previous,'no_previous_release');
    const path=release(old.previous);
    info=read(join(path,'.build.json'));
    check(info?.id===old.previous && versionAt(path)===info.version,'rollback_invalid');
    health(path,temp);
  } else {
    const candidate=fetchSource(repo,temp);
    const latest=versionAt(candidate.path);
    const cmp=old?compareVersions(latest,old.version):1;
    const status={installed:old?.version||null,available:latest,update_available:cmp>0,tag:candidate.tag,commit:candidate.commit};
    if (opt.check) return {...status,pending:staged?.info.version||null};
    check(action!=='update' || old || (env.NVA_MUSE_DATA_ROOT && existsSync(join(data,'cloudflare.json'))),'installation_not_found');
    check(cmp>=0,'downgrade_requires_rollback');
    if (cmp===0 && old.commit && candidate.commit && old.commit!==candidate.commit) throw new AgentError('version_reused_with_different_commit');
    if (cmp===0 && saved && !saved.repo && repo) save(settings,{...saved,repo});
    if (cmp===0 && !opt.deploy && !(account && (config.provision || !saved.account) && !opt.local))
      return {...status,state:'current',cli,data,vault:installVault(data)};
    info=cmp===0?old:stage(candidate,old,temp);
  }
  check(!data.startsWith(source+'/') && !data.startsWith(join(root,'releases')+'/') && data!==root && !root.startsWith(data+'/'),'data_must_be_separate');
  if (saved || old) check(existsSync(data),'restore_original_data_directory');
  if (env.NVA_MUSE_DATA_ROOT && !existsSync(data) && action==='update') throw new AgentError('restore_original_data_directory');
  privateDir(data);
  const path=release(info.id);
  const existing=readdirSync(data).some(x=>x!=='demo' && x!=='vault-state.json');
  if (!saved && existing) config.provision=false;
  if (!existing && action==='update') throw new AgentError('restore_original_data_directory');
  if (saved && old && !existing) throw new AgentError('restore_original_data_directory');
  const fresh=action==='install' && !old && !saved && !existing && !existsSync(join(data,'vault-state.json'));
  if (!fresh) vault=installVault(data);
  if (!saved) save(settings,config);
  const build=pages(path,config,[existing?'update':'mobile'],'pages_preparation_failed_check_original_keys_and_names');
  check(build.cloudflare,'existing_cloudflare_settings_required');
  if (fresh) vault=installVault(data,true);
  run(path,process.execPath,['--check',join(build.upload_directory,'_worker.js')],{},'worker_validation_failed');
  save(settings,config);
  if (account && !opt.local) {
    const mode=config.provision?'mcp-new':'mcp-update';
    const auto=!!env.NVA_CF_MCP_EXECUTE;
    const args=[mode,account,...(config.setupPending?['--one-call']:[]),...(auto?['--run']:[])];
    save(pending,{info,previous:old?.id||null,domain:build.cloudflare.domain});
    const result=pages(path,config,args,'deployment_unconfirmed_check_pages_before_retry');
    if (auto && result.ready===true) {
      save(pending,{info,previous:old?.id||null,domain:build.cloudflare.domain,planId:result.planId});
      return finish(info,build.cloudflare.domain,result.planId,result.receipt);
    }
    const plan={...describe('awaiting_pages',info),active_version:old?.version||null,plan:result,
      candidate_cli:join(path,'scripts/muse-cli.sh'),next:result.submitted?'Pause. Resume status only for the saved deployment ID.':
        'Execute the deploy JSON once. After verified status run sh install.sh --finish --receipt RECEIPT'};
    save(pending,{info,previous:old?.id||null,domain:build.cloudflare.domain,plan});
    return plan;
  }
  check(opt.rollback && old && !opt.deploy,'cloudflare_required');
  activate(info,old,temp);
  return {...describe('rolled_back',info),
    cloudflare:build.cloudflare,pages:'not_deployed',next:'Run sh install.sh --deploy --account ACCOUNT_ID'};
}
function main() {
  privateDir(root);
  const lock=join(root,'.install-lock');
  try {mkdirSync(lock);} catch {throw new AgentError('another_install_in_progress');}
  let temp;
  try {
    mkdirSync(join(root,'releases'),{recursive:true});
    privateDir(join(root,'releases'));
    temp=mkdtempSync(join(realpathSync(tmpdir()),'naalab-install-'));
    return install(temp);
  } finally {
    if (temp) rmSync(temp,{recursive:true,force:true});
    rmSync(lock,{recursive:true,force:true});
  }
}
try {console.log(JSON.stringify(main()));}
catch(error) {console.error(JSON.stringify(failure(error)));process.exitCode=1;}
