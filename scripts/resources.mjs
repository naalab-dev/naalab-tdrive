import { randomBytes } from 'node:crypto';
import { constants, linkSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { check } from '../lib/common.js';

const root = process.env.NVA_MUSE_DATA_ROOT;
const file = join(root, 'cloudflare.json');

function resources(project, database, domain, generated = false) {
  check(typeof project === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(project), 'invalid_pages_name');
  check(typeof database === 'string' && /^[a-zA-Z0-9_][a-zA-Z0-9_-]*$/.test(database), 'invalid_d1_name');
  check(typeof domain === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev$/.test(domain), 'invalid_pages_host');
  return { project, database, domain, generated:generated===true, binding:'DB', origin:'https://'+domain, redirect_uri:'https://'+domain+'/callback' };
}

export function savedResources() {
  try {
    const data = JSON.parse(readFileSync(file,{encoding:'utf8',flag:constants.O_RDONLY | constants.O_NOFOLLOW}));
    return resources(data.project,data.database,data.domain,data.generated);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

// Install a complete record without overwriting another installer’s choice.
function persist(data) {
  const temporary = file+'.'+randomBytes(12).toString('hex');
  writeFileSync(temporary, JSON.stringify(data,null,2)+'\n', {flag:'wx',mode:0o600});
  try { linkSync(temporary,file); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  finally { unlinkSync(temporary); }
  const saved = savedResources();
  check(saved,'cloudflare_settings_missing');
  return saved;
}

export function adopt(project,database,domain = project+'.pages.dev') {
  const expected = resources(project,database,domain);
  const saved = savedResources() ?? persist(expected);
  check(saved.project===project && saved.database===database && saved.domain===domain,'existing_cloudflare_settings_conflict');
  return saved;
}

export function installationResources() {
  const known = savedResources();
  if (known) return known;
  const existing = readdirSync(root).some(name => name!=='demo' && name!=='vault-state.json' && !name.startsWith('cloudflare.json.'));
  if (existing) return savedResources();
  const suffix = randomBytes(8).toString('hex');
  return persist(resources('nd-'+suffix,'nd-db-'+suffix,'nd-'+suffix+'.pages.dev',true));
}
