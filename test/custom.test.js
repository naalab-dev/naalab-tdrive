import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,rmSync,writeFileSync,symlinkSync,readFileSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {custom} from '../scripts/custom.mjs';

function fixture(t) {
  const root=mkdtempSync(join(realpathSync(tmpdir()),'nva-custom-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}
test('customization rejects active content, malformed files, unsafe links and invalid layouts',t=>{
  const root=fixture(t);
  assert.equal(custom(root).enabled,false);
  const {file}=custom(root,true);
  for(const options of [{theme:'url()'},{name:'<img>'},{accent:'red;display:none'},{scripts:[]},
    {width:1},{charts:['battery','battery']},{layout:['stats']},{logo:true},{version:2}]){
    writeFileSync(file,JSON.stringify({version:1,...options}));
    assert.throws(()=>custom(root));
  }
  writeFileSync(file,'{');
  assert.throws(()=>custom(root),{code:'invalid_custom_json'});
  renameSync(file,file+'.old');
  symlinkSync(file+'.old',file);
  assert.throws(()=>custom(root),{code:'invalid_custom_file'});
  const other=fixture(t);
  symlinkSync(join(root,'custom'),join(other,'custom'));
  assert.throws(()=>custom(other,true),{code:'unsafe_custom_directory'});
});

test('MCP rebuild preserves personal input, ignores other files and blocks invalid themes before deploy',t=>{
  const root=fixture(t);
  const run=(...args)=>spawnSync('sh',['scripts/muse-cli.sh','pages',...args],{encoding:'utf8',env:{PATH:process.env.PATH,NVA_MUSE_DATA_ROOT:root}});
  const ok=(...args)=>{const r=run(...args);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);};
  assert.notEqual(run('custom-init').status,0);
  ok('mobile');
  const {file}=ok('custom-init');
  writeFileSync(file,JSON.stringify({version:1,name:'나의 차고',theme:'auto',accent:'#9244ef'}));
  writeFileSync(join(root,'custom','extra.js'),'UNEXPECTED_SCRIPT');
  const revision=ok('custom-check').revision;
  assert.equal(ok('custom-init').revision,revision);
  const plan=ok('mcp-update','1'.repeat(32));
  const bundle=readFileSync(join(plan.upload_directory,'_worker.js'),'utf8');
  assert.ok(bundle.includes(revision) && bundle.includes('나의 차고') && bundle.includes('#9244ef'));
  assert.doesNotMatch(bundle,/UNEXPECTED_SCRIPT/);
  writeFileSync(file,'{"version":1,"theme":"bad"}');
  assert.match(run('mcp-update','1'.repeat(32)).stderr,/invalid_custom_theme/);
});

test('localized defaults and chosen public name across languages, settings survive rename',async t=>{
  const root=fixture(t);
  const cli=(...args)=>{
    const r=spawnSync('sh',['scripts/muse-cli.sh','pages',...args],{encoding:'utf8',env:{PATH:process.env.PATH,NVA_MUSE_DATA_ROOT:root}});
    assert.equal(r.status,0,r.stderr);
    return JSON.parse(r.stdout);
  };
  const build=cli('mobile');
  const worker=readFileSync(join(build.upload_directory,'_worker.js'),'utf8');
  assert.ok(worker.includes('<title>내 차고</title>') && worker.includes('<title>My Garage</title>'));
  assert.ok(!worker.includes('NAALab Drive') && worker.includes('© NAALab'));
  const {file}=cli('custom-init');
  writeFileSync(file,JSON.stringify({version:1,theme:'dark',charts:['distance']}));
  cli('custom-name',"Mina's 차고");
  const settings=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(settings.theme,'dark');
  assert.deepEqual(settings.charts,['distance']);
  const out=cli('update').upload_directory;
  assert.equal(readFileSync(join(out,'_worker.js'),'utf8').split("<title>Mina's 차고</title>").length,3);
  assert.match(readFileSync(join(out,'callback.html'),'utf8'),/Mina's 차고/);
});

test('system theme and summary-first layout apply to new and previous starter settings',t=>{
  const root=fixture(t);
  const {file,settings}=custom(root,true);
  assert.equal(settings.theme,'auto');
  assert.deepEqual(settings.layout.slice(0,2),['stats','health']);
  writeFileSync(file,JSON.stringify({...settings,name:'My Place',theme:'light',accent:'#086858',
    layout:['usage','stats','health','charts','location','history']}));
  assert.deepEqual(custom(root).settings,{...settings,name:'My Place'});
  writeFileSync(file,JSON.stringify({...settings,theme:'dark',layout:[...settings.layout].reverse()}));
  assert.equal(custom(root).settings.theme,'dark');
  assert.equal(custom(root).settings.layout[0],'location');
});
