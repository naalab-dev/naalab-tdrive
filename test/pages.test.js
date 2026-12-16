import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

test('Pages upload isolation, key reuse and registration verification', t => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'vehicle-pages-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const launcher = fileURLToPath(new URL('../scripts/muse-cli.sh', import.meta.url));
  const domain = 'owner-fixture.pages.dev';
  const env = { PATH: process.env.PATH, NVA_MUSE_DATA_ROOT: root, NVA_REGION: 'na',
    NVA_CLIENT_ID: 'fixture', NVA_CLIENT_SECRET: 'fixture', NVA_REDIRECT_URI: 'https://' + domain + '/callback' };
  const run = (...args) => spawnSync('sh', [launcher, 'pages', ...args], { env, encoding: 'utf8' });
  const prepare = () => {
    const result = run('prepare');
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const first = prepare(), next = prepare();
  const keyFile = '.well-known/appspecific/com.tesla.3p.public-key.pem';
  assert.deepEqual(readdirSync(first.upload_directory).sort(), ['.well-known','_headers','callback.html','index.html']);
  assert.equal(statSync(first.signing_key_file).mode & 0o777, 0o600);
  env.PUBLIC_PEM = readFileSync(join(first.upload_directory, keyFile), 'utf8');
  assert.equal(readFileSync(join(next.upload_directory, keyFile), 'utf8'), env.PUBLIC_PEM);
  const stub = join(root, 'mock.mjs');
  writeFileSync(stub, `
    import assert from 'node:assert/strict';
    let registered = false;
    globalThis.fetch = async (url, options) => {
      const path = new URL(url).pathname;
      assert.equal(options.redirect, 'error');
      if (path==='/dashboard') return process.env.BROKEN_LOGIN ? new Response('setup',{status:503})
        : new Response('<form action="/login"><input type="password"></form>',{headers:{'X-NAALab-Custom':process.env.REVISION||'default'}});
      if (path.startsWith('/.well-known/')) {
        assert.equal(options.headers, undefined);
        return new Response(process.env.PUBLIC_PEM,{headers:{'X-NAALab-Release':process.env.TEST_VERSION||'stale','X-NAALab-Custom':process.env.REVISION||'default'}});
      }
      if (path.endsWith('/token')) {
        assert.equal(options.body.get('grant_type'), 'client_credentials');
        assert.deepEqual(options.body.getAll('scope'), ['openid vehicle_device_data']);
        return Response.json({access_token:'mock-token'});
      }
      assert.equal(options.headers.Authorization, 'Bearer mock-token');
      if (path === '/api/1/partner_accounts') {
        assert.equal(options.method, 'POST');
        assert.equal(JSON.parse(options.body).domain, 'owner-fixture.pages.dev');
        registered = true;
        return Response.json({});
      }
      assert.equal(path, '/api/1/partner_accounts/public_key');
      assert.equal(registered, process.env.EXPECT_POST === '1');
      return Response.json({response:{public_key:process.env.BAD_KEY ? 'invalid' : process.env.PUBLIC_PEM}});
    };
  `);
  env.NODE_OPTIONS = '--import=' + JSON.stringify(stub);
  assert.notEqual(run('check-release',domain).status,0);
  env.TEST_VERSION=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
  assert.equal(JSON.parse(run('check-release',domain).stdout).version,env.TEST_VERSION);
  assert.equal(JSON.parse(run('check-update',domain).stdout).login_verified,true);
  env.REVISION=JSON.parse(run('custom-name','Blue Garage').stdout).revision;
  assert.equal(JSON.parse(run('check-update',domain).stdout).custom_revision,env.REVISION);
  env.REVISION='wrong';
  assert.match(run('check-update',domain).stderr,/production_custom_mismatch/);
  env.BROKEN_LOGIN='1';
  assert.notEqual(run('check-update',domain).status,0);
  delete env.BROKEN_LOGIN;
  env.EXPECT_POST = '1';
  assert.equal(run('register', domain).status, 0);
  env.EXPECT_POST = '0';
  assert.equal(JSON.parse(run('verify', domain).stdout).registered_key_matches, true);
  env.BAD_KEY = '1';
  assert.equal(run('verify', domain).status, 1);
  assert.equal(run('register', 'owner-fixture.pages.dev.evil.test').status, 1);
});

test('Muse installer reuses a user key and creates independent keys for separate users', t => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'vehicle-install-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const installer = fileURLToPath(new URL('../scripts/install.sh', import.meta.url));
  function install(user) {
    const result = spawnSync('sh', [installer, '--muse'], {
      env: { PATH: process.env.PATH, NVA_MUSE_DATA_ROOT: join(root, user) }, encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
    const paths = JSON.parse(result.stdout.trim().split('\n').at(-1));
    const status=spawnSync('sh',[join(dirname(installer),'muse-cli.sh'),'vault','status'],{
      env:{PATH:process.env.PATH,NVA_MUSE_DATA_ROOT:join(root,user)},encoding:'utf8'});
    assert.deepEqual(JSON.parse(status.stdout),{ready:true,backend:'vm-signing-v1',created:false});
    return readFileSync(join(paths.upload_directory, '.well-known/appspecific/com.tesla.3p.public-key.pem'), 'utf8');
  }
  const first = install('user-a');
  assert.equal(install('user-a'), first);
  assert.notEqual(install('user-b'), first);
});

test('random names persist across upgrades and legacy installs adopt only existing names', t=>{
  const root = mkdtempSync(join(realpathSync(tmpdir()),'nva-names-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const cli = fileURLToPath(new URL('../scripts/muse-cli.sh',import.meta.url));
  function run(user,...args) {
    const result = spawnSync('sh',[cli,'pages',...args],{encoding:'utf8',
      env:{PATH:process.env.PATH,NVA_MUSE_DATA_ROOT:join(root,user)}});
    return JSON.parse(result.status===0 ? result.stdout : result.stderr);
  }
  assert.equal(run('empty','update').error,'existing_cloudflare_settings_required');
  assert.equal(run('empty','names').cloudflare,null);
  const first = run('new','mobile').cloudflare;
  assert.match(first.project,/^nd-[a-f0-9]{16}$/);
  assert.equal(first.database,'nd-db-'+first.project.slice(3));
  assert.equal(first.redirect_uri,'https://'+first.project+'.pages.dev/callback');
  assert.deepEqual(run('new','update').cloudflare,first);
  assert.deepEqual(run('new','mobile').cloudflare,first);
  assert.notEqual(run('other','prepare').cloudflare.project,first.project);
  assert.equal(run('new','adopt','other','other-db').error,'existing_cloudflare_settings_conflict');
  assert.deepEqual(run('new','names').cloudflare,first);
  const legacy = join(root,'new','cloudflare.json');
  rmSync(legacy);
  assert.equal(run('new','mobile').needs_adoption,true);
  const imported=run('new','adopt','old-project','owner_db','old-project-123.pages.dev');
  assert.equal(imported.database,'owner_db');
  assert.deepEqual(run('new','update').cloudflare,imported);
  assert.equal(statSync(legacy).mode & 0o777,0o600);
});
