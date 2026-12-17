import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,realpathSync,rmSync,readFileSync,writeFileSync,copyFileSync,statSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {releaseFiles,compareVersions} from '../scripts/release.mjs';

const src=fileURLToPath(new URL('../',import.meta.url));
function fixture(t) {
  const base=mkdtempSync(join(realpathSync(tmpdir()),'nva-git-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const repo=join(base,'repo'),root=join(base,'owner'),data=join(root,'data');
  mkdirSync(repo);
  const env={HOME:base,PATH:process.env.PATH,NVA_INSTALL_ROOT:root,GIT_CONFIG_NOSYSTEM:'1'};
  const git=(...args)=>execFileSync('git',args,{cwd:repo,env,stdio:'pipe'});
  git('init','-q');git('config','user.name','Test');git('config','user.email','test@example.invalid');
  for (const file of releaseFiles(src)) {
    mkdirSync(dirname(join(repo,file)),{recursive:true});
    copyFileSync(join(src,file),join(repo,file));
  }

  // Only the isolated fixture serves the candidate's public key and login page.
  const pagesFile=join(repo,'scripts/pages.mjs');
  writeFileSync(pagesFile,readFileSync(pagesFile,'utf8')+`
async function fetch(url) {
  const headers={'X-NAALab-Release':version,'X-NAALab-Custom':custom(root).revision};
  if(url.endsWith('/dashboard'))return new Response('<form action="/login"><input type="password"></form>',{headers});
  if(url.endsWith(resource))return new Response(localPublicKey().export({format:'pem',type:'spki'}),{headers});
  throw Error('unexpected_test_url');
}
`);
  const publish=(version,broken=false)=>{
    const path=join(repo,'package.json');
    const pkg=JSON.parse(readFileSync(path,'utf8'));
    writeFileSync(path,JSON.stringify({...pkg,version}));
    if (broken) writeFileSync(join(repo,'bin/nva.js'),'throw new Error("bad build");');
    git('add','.');git('commit','-qm',version);git('tag','-a','v'+version,'-m',version);
  };
  const run=(args,code=0,cwd=repo,extra={})=>{
    const r=spawnSync('sh',args,{cwd,env:{...env,...extra},encoding:'utf8'});
    assert.equal(r.status,code,JSON.stringify({out:r.stdout,err:r.stderr}));
    return JSON.parse(code?r.stderr:r.stdout);
  };
  const complete=staged=>{
    assert.equal(staged.state,'awaiting_pages');
    const receipt=staged.plan.planId+'.'+'b'.repeat(32);
    return run(['install.sh','--finish','--receipt',receipt]);
  };
  return {root,repo,data,run,publish,git,env,complete};
}
test('Git tags, idempotent install, update check, rollback and failed update preserve user data',t=>{
  const {repo,root,data,run,publish,git,complete}=fixture(t);
  assert.ok(compareVersions('1.10.0','1.9.9')>0);
  publish('0.5.0');
  git('tag','v9.0.0-rc.1');
  for(const extra of [[],['--local']]){
    assert.equal(run(['install.sh',repo,...extra]).state,'cloudflare_required');
    assert.equal(existsSync(join(root,'current')),false);
    assert.equal(existsSync(data),false);
  }
  const staged=run(['install.sh',repo,'--account','a'.repeat(32)]);
  const initial=complete(staged);
  assert.equal(initial.state,'deployed');
  assert.deepEqual(staged.vault,{ready:true,backend:'vm-signing-v1',created:true});
  assert.equal(initial.version,'0.5.0');
  const personal=run([initial.cli,'pages','custom-init']);
  writeFileSync(personal.file,JSON.stringify({version:1,name:'Owner Garage',theme:'auto'}));
  const revision=run([initial.cli,'pages','custom-check']).revision;
  const key=join(data,'vehicle-signing.pem'),inode=statSync(key).ino;
  writeFileSync(join(data,'sentinel'),'keep');
  const active=join(root,'current');
  const before=realpathSync(active);
  assert.equal(run(['install.sh',repo]).state,'current');
  assert.equal(realpathSync(active),before);
  publish('0.6.0');
  const check=run(['update.sh','--check'],0,active);
  assert.equal(check.available,'0.6.0');
  assert.equal(check.update_available,true);
  assert.equal(realpathSync(active),before);
  const updated=run(['update.sh'],0,active);
  assert.equal(updated.plan.maxCalls,1);
  assert.equal(complete(updated).state,'deployed');
  assert.notEqual(realpathSync(active),before);
  assert.equal(run([initial.cli,'pages','custom-check']).revision,revision);
  const rebuilt=run([initial.cli,'pages','update']);
  assert.match(readFileSync(join(rebuilt.upload_directory,'_worker.js'),'utf8'),/Owner Garage/);
  assert.deepEqual(run([initial.cli,'pages','names']).cloudflare,staged.plan.cloudflare);
  assert.equal(run(['update.sh','--rollback','--local'],0,active).state,'rolled_back');
  assert.equal(realpathSync(active),before);
  const binary=join(repo,'bin/nva.js');
  writeFileSync(binary,readFileSync(binary,'utf8')+`
import { realpathSync as activePath } from 'node:fs';
if (activePath(${JSON.stringify(active)})===process.cwd()) process.exit(17);
`);
  publish('0.6.1');
  const unhealthy=run(['update.sh'],0,active);
  assert.equal(run(['install.sh','--finish','--receipt',unhealthy.plan.planId+'.'+'b'.repeat(32)],1).error,'doctor_failed');
  run(['update.sh','--cancel']);
  assert.equal(realpathSync(active),before);
  publish('0.7.0',true);
  assert.equal(run(['update.sh'],1,active).error,'doctor_failed');
  assert.equal(realpathSync(active),before);
  assert.equal(statSync(key).ino,inode);
  assert.equal(readFileSync(join(data,'sentinel'),'utf8'),'keep');
  assert.equal(run(['install.sh',repo],1,src,{NVA_MUSE_DATA_ROOT:join(root,'other')}).error,'data_directory_mismatch');
});
test('Muse MCP staging leaves current active until verified, cancel is local and preserves keys',t=>{
  const {repo,root,data,run,publish,complete}=fixture(t);
  publish('0.5.0');
  complete(run(['install.sh',repo,'--account','a'.repeat(32)]));
  const active=join(root,'current'),before=realpathSync(active);
  const inode=statSync(join(data,'mobile-signing.pem')).ino;
  publish('0.5.1');
  const staged=run(['update.sh','--account','a'.repeat(32)]);
  assert.equal(staged.state,'awaiting_pages');
  assert.equal(staged.plan.steps[0].stage,'deploy');
  assert.equal(staged.plan.maxCalls,1);
  assert.equal(realpathSync(active),before);
  assert.deepEqual(run(['update.sh']),staged);
  assert.equal(run(['update.sh','--cancel']).state,'staging_cancelled');
  assert.equal(statSync(join(data,'mobile-signing.pem')).ino,inode);
  const failed=run(['update.sh'],1,active,{NVA_CF_MCP_EXECUTE:'/no/such/adapter'});
  assert.equal(failed.error,'deployment_unconfirmed_check_pages_before_retry');
  assert.equal(realpathSync(active),before);
});
test('legacy data is adopted without provisioning, release archive contains no untracked files',t=>{
  const {repo,data,run,publish,env}=fixture(t);
  publish('0.5.0');
  const legacy=run(['scripts/muse-cli.sh','pages','mobile'],0,src,{NVA_MUSE_DATA_ROOT:data});
  const plan=run(['install.sh',repo,'--account','a'.repeat(32)],0,src,{NVA_MUSE_DATA_ROOT:data});
  assert.equal(plan.plan.steps[0].stage,'deploy');
  assert.equal(plan.plan.maxCalls,2);
  assert.equal(run(['install.sh','--finish'],1).error,'verified_mcp_status_receipt_required');
  assert.equal(run(['install.sh','--finish','--receipt','a'.repeat(32)+'.'+'b'.repeat(32)],1).error,
    'verified_mcp_status_receipt_required');
  assert.deepEqual(plan.plan.cloudflare,legacy.cloudflare);
  writeFileSync(join(repo,'.npmrc'),'fixture');
  writeFileSync(join(repo,'scripts','scratch.txt'),'fixture');
  const zip=JSON.parse(execFileSync(process.execPath,['scripts/release.mjs','v0.5.0'],{cwd:repo,env,encoding:'utf8'}));
  assert.match(zip.sha256,/^[a-f0-9]{64}$/);
  const path=join(repo,'dist',zip.name);
  assert.ok(existsSync(path+'.sha256'));
  const files=execFileSync('unzip',['-Z1',path],{encoding:'utf8'});
  assert.doesNotMatch(files,/scratch|\.npmrc|\.pem|\.sqlite/);
  assert.match(files,/README_KO.md/);
  assert.match(files,/\.github\/workflows\/release.yml/);
});

test('a fresh Git clone discovers its origin, falls back to HEAD and refuses a different repository',t=>{
  const {repo,root,run,git,env}=fixture(t);
  git('add','.');
  git('commit','-qm','initial');
  const checkout=join(dirname(root),'clone');
  execFileSync('git',['clone','-q',repo,checkout],{env,stdio:'pipe'});
  const result=run(['install.sh','--account','a'.repeat(32)],0,checkout);
  assert.equal(result.state,'awaiting_pages');
  assert.equal(run(['install.sh','--finish','--receipt',result.plan.planId+'.'+'b'.repeat(32)],0,checkout).state,'deployed');
  const status=run(['update.sh','--check'],0,join(root,'current'));
  assert.equal(status.tag,null);
  assert.equal(status.commit,git('rev-parse','HEAD').toString().trim());
  assert.equal(run(['install.sh',checkout],1,checkout).error,'repository_mismatch');
});
