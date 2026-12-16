import { readFileSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { check } from '../lib/common.js';

export function versionAt(root) {
  const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
  check(['naalab-tdrive','@naalab/vehicle-agent'].includes(pkg.name) && /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.test(pkg.version),'invalid_release');
  return pkg.version;
}
export function compareVersions(a,b) {
  const right=b.split('.').map(Number);
  return a.split('.').map(Number).reduce((result,n,i)=>result || n-right[i],0);
}
export function releaseFiles(root) {
  const list=JSON.parse(readFileSync(join(root,'scripts/release-files.json'),'utf8'));
  check(Array.isArray(list) && list.includes('scripts/release-files.json') && list.includes('package.json'),'invalid_manifest');
  for (const file of list) {
    check(/^(?:(?:bin|lib|scripts|test|examples|templates\/(?:pages|mobile))\/[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*|[A-Za-z_]+\.md|package(?:-lock)?\.json|install\.sh|update\.sh|\.env\.example|\.gitignore|\.github\/workflows\/release\.yml)$/.test(file) &&
      !/\.(?:pem|key|sqlite|db|zip)$|cloudflare\.json$/i.test(file),'invalid_release_path');
    let path=root;
    for (const part of file.split('/')) {
      path=join(path,part);
      check(!lstatSync(path).isSymbolicLink(),'release_symlink');
    }
    check(lstatSync(path).isFile(),'invalid_release_file');
  }
  return list;
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const root=fileURLToPath(new URL('../',import.meta.url));
  const version=versionAt(root), files=releaseFiles(root);
  const tag=process.argv[2];
  check(!tag || tag==='v'+version,'tag_version_mismatch');
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
  check(!git('status','--porcelain','--',...files).trim(),'release_files_not_committed');
  check(git('ls-files','--',...files).trim().split('\n').length===files.length,'incomplete_release');
  if (tag) check(git('rev-parse','HEAD')===git('rev-parse','refs/tags/'+tag+'^{commit}'),'tag_commit_mismatch');
  const out=join(root,'dist');
  mkdirSync(out,{recursive:true});
  const name='naalab-tdrive-muse-'+version+'.zip', path=join(out,name);
  git('archive','--format=zip','--prefix=naalab-tdrive/','--output='+path,'HEAD','--',...files);
  const hash=createHash('sha256').update(readFileSync(path)).digest('hex');
  writeFileSync(path+'.sha256',hash+'  '+name+'\n');
  console.log(JSON.stringify({version,name,sha256:hash}));
}
