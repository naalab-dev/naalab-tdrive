import { check } from '../lib/common.js';

// Only the explicit first-install command is allowed to contact the management API.
export async function provision(config, env = process.env, fetchImpl = fetch) {
  check(config?.generated === true, 'new_installation_required');

  const account = env.CLOUDFLARE_ACCOUNT_ID;
  const token = env.CLOUDFLARE_API_TOKEN;
  check(/^[a-f0-9]{32}$/i.test(account ?? '') && token, 'cloudflare_credentials_required');
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + account;
  async function api(path, method='GET', body, allowMissing=false) {
    const response = await fetchImpl(base+path,{
      method, redirect:'error', signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer '+token, 'Content-Type':'application/json'},
      body:body ? JSON.stringify(body) : undefined
    });
    if (allowMissing && response.status===404) return null;
    check(response.ok,'cloudflare_'+method+'_'+response.status);
    const data = await response.json();
    check(data.success===true && data.result,'cloudflare_invalid_response');
    return data.result;
  }
  return ensureProject(config, api, true, check);
}

// Shared by the legacy CLI and the self-contained OAuth MCP program.
export async function ensureProject(config, api, create, check) {
  const {project,database,domain} = config;
  const path = '/pages/projects/'+project;
  let pages = await api(path,'GET',undefined,true);
  if (!pages) {
    check(create,'existing_project_required');
    await api('/pages/projects','POST',{name:project,production_branch:'main'});
    pages = await api(path);
  }
  check(pages.name===project && pages.subdomain===domain,'cloudflare_project_mismatch');
  const production = pages.deployment_configs?.production;
  check(production && !pages.source?.type,'expected_direct_upload_project');
  const bindings = production.d1_databases ?? {};
  const existing = bindings.DB;
  const databases = await api('/d1/database?name='+encodeURIComponent(database));
  check(Array.isArray(databases),'invalid_d1_list');
  let db = databases.find(item=>item.name===database);
  if (existing) {
    check(db && existing.id===db.uuid,'existing_db_binding_conflict');
  } else {
    check(create,'existing_binding_required');
    check(!pages.canonical_deployment && !Object.keys(production.env_vars??{}).length,
      'existing_project_binding_repair_required');
    if (!db) db = await api('/d1/database','POST',{name:database});
    check(db.name===database && db.uuid,'invalid_d1_result');
    await api(path,'PATCH',{deployment_configs:{production:{
      d1_databases:{...bindings,DB:{id:db.uuid}}
    }}});
  }
  const verified = await api(path);
  check(db.uuid && verified.deployment_configs?.production?.d1_databases?.DB?.id===db.uuid,
    'cloudflare_binding_unverified');
  return {project,database,domain,branch:verified.production_branch,binding:'DB',verified:true};
}
