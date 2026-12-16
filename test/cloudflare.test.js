import test from 'node:test';
import assert from 'node:assert/strict';
import { provision } from '../scripts/cloudflare.mjs';

test('Pages and D1 creation resumes safely and preserves existing bindings', async () => {
  const config = {generated:true,project:'nd-test',database:'nd-db-test',domain:'nd-test.pages.dev'};
  const env = {CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'mock'};
  const databases = [];
  let pages, fail = true;
  const writes = [];
  const fake = async (url,{method,body}) => {
    const result = data => Response.json({success:true,result:data});
    if (method!=='GET') writes.push(method);
    if (url.includes('/d1/database')) {
      if (method==='GET') return result(databases);
      databases.push({name:config.database,uuid:'fixture'});
      return result(databases[0]);
    }
    if (method==='POST') {
      pages={name:config.project,subdomain:config.domain,deployment_configs:{production:{d1_databases:{OTHER:{id:'keep'}}}}};
    }
    if (method==='PATCH') {
      if (fail) return new Response(null,{status:503});
      const patch=JSON.parse(body);
      assert.deepEqual(Object.keys(patch.deployment_configs.production),['d1_databases']);
      pages.deployment_configs=patch.deployment_configs;
    }
    return pages ? result(pages) : new Response(null,{status:404});
  };
  await assert.rejects(provision({...config,generated:false},env,fake),{code:'new_installation_required'});
  await assert.rejects(provision(config,env,fake),{code:'cloudflare_PATCH_503'});
  fail=false;
  assert.equal((await provision(config,env,fake)).verified,true);
  assert.equal((await provision(config,env,fake)).verified,true);
  const bindings=pages.deployment_configs.production.d1_databases;
  assert.equal(bindings.OTHER.id,'keep');
  bindings.DB.id='another';
  await assert.rejects(provision(config,env,fake),{code:'existing_db_binding_conflict'});
  assert.deepEqual(writes,['POST','POST','PATCH','PATCH']);
});
