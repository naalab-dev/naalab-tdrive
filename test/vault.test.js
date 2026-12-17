import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,copyFileSync,mkdtempSync,realpathSync,writeFileSync,rmSync,existsSync,readFileSync,statSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {releaseFiles} from '../scripts/release.mjs';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';

// Isolated fake host. Its test-only storage is outside both program and data directories.
function host(t) {
  const base=mkdtempSync(join(realpathSync(tmpdir()),'nva-host-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const source=join(base,'checkout');
  for (const rel of releaseFiles(process.cwd())) {
    mkdirSync(dirname(join(source,rel)),{recursive:true});
    copyFileSync(rel,join(source,rel));
  }

  // Only the isolated fixture serves the candidate's public key and login page.
  const pagesFile=join(source,'scripts/pages.mjs');
  writeFileSync(pagesFile,readFileSync(pagesFile,'utf8')+`
async function fetch(url) {
  const headers={'X-NAALab-Release':version,'X-NAALab-Custom':custom(root).revision};
  if(url.endsWith('/dashboard'))return new Response('<form action="/login"><input type="password"></form>',{headers});
  if(url.endsWith(resource))return new Response(localPublicKey().export({format:'pem',type:'spki'}),{headers});
  throw Error('unexpected_test_url');
}
`);
  const adapter=join(base,'store'),root=join(base,'managed'),data=join(root,'data');
  const env={HOME:base,PATH:process.env.PATH,NVA_INSTALL_ROOT:root,NVA_MUSE_SECRET_STORE:adapter};
  writeFileSync(adapter,`#!/usr/bin/env node
const fs=require('node:fs');
const [op,name,scope]=process.argv.slice(2);
if(name!=='NVA_VAULT_KEY'||!/^[a-f0-9]{32}$/.test(scope)||process.env.NVA_VAULT_KEY)process.exit(9);
const slot=__dirname+'/fixture';
if(op==='get'){
  if(!fs.existsSync(slot))process.exit(3);
  fs.writeFileSync(3,fs.readFileSync(slot));
}else if(op==='create'){
  fs.appendFileSync(__dirname+'/writes','1');
  if(fs.existsSync(slot))process.exit(5);
  const input=fs.readFileSync(0);
  if(input.length!==44||Buffer.from(input.toString(),'base64').length!==32)process.exit(9);
  fs.writeFileSync(slot,input,{flag:'wx',mode:0o600});
}else process.exit(9);
`,{mode:0o700});
  const run=(args,success=true)=>{
    const r=spawnSync('sh',args,{cwd:source,env,encoding:'utf8'});
    assert.equal(r.status===0,success);
    assert.doesNotMatch(r.stdout+r.stderr,/[A-Za-z0-9+/]{43}=/);
    return JSON.parse((success?r.stdout:r.stderr||r.stdout).trim());
  };
  const install=(success=true)=>{
    const staged=run(['install.sh','--account','a'.repeat(32)],success);
    if(success && staged.state==='awaiting_pages'){
      const receipt=staged.plan.planId+'.'+'b'.repeat(32);
      assert.equal(run(['install.sh','--finish','--receipt',receipt]).state,'deployed');
    }
    return staged;
  };
  return {root,base,data,env,run,install,slot:join(base,'fixture'),writes:()=>statSync(join(base,'writes')).size,
    cli:(args,success)=>run([join(root,'current/scripts/muse-cli.sh'),...args],success)};
}
test('new install writes one vault entry, live CLI and update reuse it and fail closed on loss',t=>{
  const h=host(t);
  assert.deepEqual(h.install().vault,{ready:true,backend:'host',created:true});
  assert.equal(h.writes(),1);
  assert.equal(h.cli(['vault','status']).ready,true);
  assert.equal(h.cli(['live','schedule','status']).enabled,false);
  assert.equal(h.run(['update.sh']).vault.created,false);
  assert.equal(h.cli(['vault','init']).created,false);
  assert.equal(h.writes(),1);
  const state=JSON.parse(readFileSync(join(h.data,'vault-state.json'),'utf8'));
  assert.deepEqual(Object.keys(state).sort(),['fingerprint','scope']);
  renameSync(h.slot,h.slot+'.backup');
  assert.equal(h.run(['update.sh'],false).error,'original_vault_key_required');
  assert.equal(h.cli(['vault','init']).error,'original_vault_key_required');
  assert.equal(h.cli(['live','status'],false).error,'original_vault_key_required');
  assert.equal(h.writes(),1);
  h.env.NVA_VAULT_KEY=randomBytes(32).toString('base64');
  assert.equal(h.run(['update.sh'],false).error,'vault_unlock_failed');
});
test('no provider leaves demo available, explicit first setup completes without an existing live database',t=>{
  const h=host(t);
  const adapter=h.env.NVA_MUSE_SECRET_STORE;
  delete h.env.NVA_MUSE_SECRET_STORE;
  h.env.NVA_MUSE_DATA_ROOT=h.data;
  assert.equal(h.run(['scripts/muse-cli.sh','vault','init']).error,'secret_store_unavailable');
  assert.equal(h.install().vault.ready,false);
  assert.equal(h.cli(['live','status'],false).error,'secret_store_unavailable');
  assert.equal(existsSync(join(h.data,'live')),false);
  assert.ok(h.cli(['demo','vehicles']).vehicles.length);
  h.env.NVA_MUSE_SECRET_STORE=adapter;
  assert.equal(h.run(['update.sh']).vault.created,false);
  assert.equal(h.cli(['vault','init']).created,true);
  assert.equal(h.writes(),1);
});
test('create-only host receives a private pipe and must inject the original key before live use',t=>{
  const h=host(t);
  h.env.NVA_MUSE_SECRET_CREATE=h.env.NVA_MUSE_SECRET_STORE;
  delete h.env.NVA_MUSE_SECRET_STORE;
  assert.equal(h.install().vault.error,'awaiting_host_injection');
  assert.equal(h.cli(['live','status'],false).error,'awaiting_host_injection');
  assert.equal(h.run(['update.sh']).vault.ready,false);
  assert.equal(h.writes(),1);
  h.env.NVA_VAULT_KEY=readFileSync(h.slot,'utf8');
  assert.equal(h.cli(['vault','status']).ready,true);
  assert.equal(h.run(['update.sh']).vault.backend,'host-injection');
  assert.equal(h.cli(['live','status']).mode,'live');
  assert.equal(h.writes(),1);
});
test('legacy live database requires the original injected key even without a marker',t=>{
  const h=host(t);
  const original=randomBytes(32).toString('base64');
  h.env.NVA_MUSE_DATA_ROOT=h.data;
  h.env.NVA_VAULT_KEY=original;
  h.run(['scripts/muse-cli.sh','pages','mobile']);
  h.run(['scripts/muse-cli.sh','live','status']);
  assert.equal(existsSync(join(h.data,'vault-state.json')),false);
  delete h.env.NVA_VAULT_KEY;
  assert.equal(h.install(false).error,'original_vault_key_required');
  h.env.NVA_VAULT_KEY=randomBytes(32).toString('base64');
  assert.equal(h.install(false).error,'vault_unlock_failed');
  h.env.NVA_VAULT_KEY=original;
  assert.equal(h.install().vault.ready,true);
  assert.equal(existsSync(h.slot),false);
});

test('pending Muse setup pins VM signing derivation across processes and updates without creating a host secret',t=>{
  const h=host(t);
  delete h.env.NVA_MUSE_SECRET_STORE;
  h.env.NVA_MUSE_DATA_ROOT=h.data;
  assert.equal(h.run(['scripts/muse-cli.sh','vault','init']).error,'secret_store_unavailable');
  h.run(['scripts/muse-cli.sh','pages','mobile']);
  const before=readFileSync(join(h.data,'vault-state.json'),'utf8');
  assert.equal(h.install().vault.error,'secret_store_unavailable');
  assert.equal(readFileSync(join(h.data,'vault-state.json'),'utf8'),before);
  const marker=join(h.data,'vault-state.json'),pem=join(h.data,'mobile-signing.pem');
  const scope=JSON.parse(readFileSync(marker)).scope,ino=statSync(pem).ino;
  const init=['vault','init','--vm-signing'];
  assert.deepEqual(h.cli(init),{ready:true,backend:'vm-signing-v1',created:true});
  const state=JSON.parse(readFileSync(marker));
  assert.equal(state.scope,scope);
  assert.deepEqual(Object.keys(state).sort(),['backend','fingerprint','scope']);
  assert.equal(h.cli(['live','schedule','status']).enabled,false);
  assert.equal(h.cli(['vault','status']).backend,'vm-signing-v1');
  assert.equal(h.run(['update.sh']).vault.ready,true);
  assert.equal(h.cli(init).created,false);
  assert.equal(statSync(pem).ino,ino);
  assert.equal(existsSync(h.slot),false);
  h.env.NVA_VAULT_KEY=randomBytes(32).toString('base64');
  assert.equal(h.cli(['vault','status'],false).error,'vault_unlock_failed');
  delete h.env.NVA_VAULT_KEY;
  renameSync(pem,pem+'.backup');
  assert.equal(h.cli(init,false).error,'vm_signing_key_unavailable');
  copyFileSync(join(h.data,'vehicle-signing.pem'),pem);
  assert.equal(h.cli(['live','status'],false).error,'vault_unlock_failed');
  assert.equal(h.run(['update.sh'],false).error,'vault_unlock_failed');
  renameSync(pem+'.backup',pem);
  assert.deepEqual(JSON.parse(readFileSync(marker)),state);
  assert.equal(h.cli(['live','status']).mode,'live');
});

test('VM initialization cannot replace host provisioning or adopt an existing live directory',t=>{
  const h=host(t),init=['vault','init','--vm-signing'];
  h.install();
  delete h.env.NVA_MUSE_SECRET_STORE;
  assert.equal(h.cli(init,false).error,'original_vault_key_required');
  renameSync(join(h.data,'vault-state.json'),join(h.base,'saved'));
  mkdirSync(join(h.data,'live'));
  assert.equal(h.cli(init,false).error,'original_vault_key_required');
  assert.equal(existsSync(join(h.data,'vault-state.json')),false);
});

test('ZIP VM setup requires a private signing file and separates scopes for the same signing key',async t=>{
  const h=host(t),init=['scripts/muse-cli.sh','vault','init','--vm-signing'];
  delete h.env.NVA_MUSE_SECRET_STORE;
  h.env.NVA_MUSE_DATA_ROOT=h.data;
  assert.equal(h.run(init,false).error,'vm_signing_key_unavailable');
  assert.deepEqual(h.run(['scripts/muse-cli.sh','pages','mobile']).vault,
    {ready:true,backend:'vm-signing-v1',created:true});
  const key=join(h.data,'mobile-signing.pem');
  const {chmodSync,symlinkSync}=await import('node:fs');
  chmodSync(key,0o644);
  assert.equal(h.run(init,false).error,'private_key_permissions');
  chmodSync(key,0o600);
  assert.equal(h.run(init).created,false);
  const other=join(h.base,'other');
  mkdirSync(other,{mode:0o700});
  h.env.NVA_MUSE_DATA_ROOT=other;
  const target=join(other,'mobile-signing.pem');
  symlinkSync(key,target);
  assert.equal(h.run(init,false).error,'vm_signing_key_unavailable');
  rmSync(target);
  copyFileSync(key,target);
  assert.equal(h.run(init).created,true);
  const fp=dir=>JSON.parse(readFileSync(join(dir,'vault-state.json'))).fingerprint;
  assert.notEqual(fp(h.data),fp(other));
});

test('fresh install derives automatically, ignores ambient D-Bus and keeps the backend on update',t=>{
  const h=host(t),adapter=h.env.NVA_MUSE_SECRET_STORE;
  delete h.env.NVA_MUSE_SECRET_STORE;
  h.env.DBUS_SESSION_BUS_ADDRESS='unix:path=/unavailable';
  const installed=h.install();
  assert.deepEqual(installed.vault,{ready:true,backend:'vm-signing-v1',created:true});
  const marker=join(h.data,'vault-state.json'),before=readFileSync(marker,'utf8');
  assert.equal(existsSync(join(h.data,'live')),false);
  assert.equal(h.cli(['live','schedule','status']).enabled,false);
  h.env.NVA_MUSE_SECRET_STORE=adapter;
  assert.deepEqual(h.run(['update.sh']).vault,{ready:true,backend:'vm-signing-v1',created:false});
  assert.equal(readFileSync(marker,'utf8'),before);
  assert.equal(existsSync(h.slot),false);
});

test('ZIP mcp-new automatically provisions after demo and mcp-update never initializes a missing vault',t=>{
  const h=host(t);
  delete h.env.NVA_MUSE_SECRET_STORE;
  h.env.NVA_MUSE_DATA_ROOT=h.data;
  const launch=(...args)=>h.run(['scripts/muse-cli.sh',...args]);
  launch('demo','vehicles');
  launch('pages','mcp-new','a'.repeat(32));
  assert.deepEqual(launch('vault','status'),{ready:true,backend:'vm-signing-v1',created:false});
  const marker=join(h.data,'vault-state.json');
  renameSync(marker,join(h.base,'backup'));
  launch('pages','mcp-update','a'.repeat(32));
  launch('pages','mobile');
  assert.equal(existsSync(marker),false);
});
