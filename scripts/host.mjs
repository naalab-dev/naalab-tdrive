import {spawnSync} from 'node:child_process';
import {join,dirname,basename,resolve,isAbsolute} from 'node:path';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {accessSync,constants,existsSync,lstatSync,realpathSync,mkdtempSync,rmSync,readFileSync,writeFileSync,renameSync,unlinkSync,linkSync} from 'node:fs';
import {check} from '../lib/common.js';

// A shell can test a child process, but cannot tell whether its parent AI
// supports local server registration. Only accept an explicit host capability.
export function selectTransport(opt,env,saved) {
  const method=opt.transport??'auto';
  check(['auto','cli','mcp'].includes(method),'invalid_transport');
  if(method!=='auto')return method;
  if(env.NVA_HOST_STDIO==='0')return 'cli';
  if(opt.stdio || env.NVA_HOST_STDIO==='1' || env.NVA_HOST_MCP_CONFIG)return 'mcp';
  return saved?.transport==='mcp'?'mcp':'cli';
}

export function probeStdio(path,temp,minimal){
  const dir=mkdtempSync(join(temp,'probe-mcp-'));
  try {
    const requests=[
      {id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'nva-check',version:'1'}}},
      {method:'notifications/initialized'},
      {id:2,method:'tools/list'}
    ];
    const result=spawnSync(process.execPath,['bin/nva.js','--demo','--data-dir',dir,'mcp'],{
      cwd:path,env:minimal,timeout:15000,encoding:'utf8',maxBuffer:256*1024,
      input:requests.map(r=>JSON.stringify({jsonrpc:'2.0',...r})).join('\n')+'\n'
    });
    if(result.status!==0)return false;
    const [hello,list]=result.stdout.trim().split('\n').map(line=>JSON.parse(line));
    const tools=list?.result?.tools;
    return hello?.id===1 && hello.result?.serverInfo?.name==='naalab-tdrive' &&
      list?.id===2 && Array.isArray(tools) && tools.some(t=>t.name==='get_vehicle') &&
      !tools.some(t=>['execute_command','run_command'].includes(t.name));
  } catch {return false;}
  finally {rmSync(dir,{recursive:true,force:true});}
}

export function storageAvailable(path) {
  if(!isAbsolute(path) || resolve(path)!==path || path==='/' || /[\r\n]/.test(path))return false;
  try {
    let parent=path;
    while(!existsSync(parent))parent=dirname(parent);
    const st=lstatSync(parent);
    if(realpathSync(parent)!==parent || !st.isDirectory())return false;
    if(parent===path && (st.uid!==process.getuid() || (st.mode&0o077)))return false;
    accessSync(parent,constants.W_OK|constants.X_OK);
    return true;
  } catch {return false;}
}

// Only an explicitly supplied, trusted host configuration may be extended.
// Never search other applications, return their entries or replace a conflicting server.
function register(path,entry){
  if(!isAbsolute(path) || resolve(path)!==path || !['.mcp.json','mcp.json','claude_desktop_config.json'].includes(basename(path)))return 'invalid_config_path';
  const parent=dirname(path);
  const dir=lstatSync(parent);
  if(!dir.isDirectory() || realpathSync(parent)!==parent || dir.uid!==process.getuid() || (dir.mode&0o022))return 'unsafe_config_path';
  const stat=lstatSync(path,{throwIfNoEntry:false});
  if(stat && (!stat.isFile() || stat.uid!==process.getuid() || stat.nlink!==1 || (stat.mode&0o022) || stat.size>1048576))return 'unsafe_config_path';
  const original=stat?readFileSync(path,'utf8'):null;
  const config=stat?JSON.parse(original):{};
  const object=v=>v && typeof v==='object' && !Array.isArray(v);
  if(!object(config) || (Object.hasOwn(config,'mcpServers') && !object(config.mcpServers)))return 'invalid_config';
  config.mcpServers??={};
  const name='naalab-tdrive';
  if(Object.hasOwn(config.mcpServers,name)){
    return isDeepStrictEqual(config.mcpServers[name],entry)?'unchanged':'existing_entry_conflict';
  }
  config.mcpServers[name]=entry;
  const temp=path+'.'+randomUUID();
  writeFileSync(temp,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
  try {
    if(stat){
      if(lstatSync(path).ino!==stat.ino || readFileSync(path,'utf8')!==original)return 'config_changed';
      renameSync(temp,path);
    } else linkSync(temp,path);
    return 'configured';
  } finally {if(existsSync(temp))unlinkSync(temp);}
}

export function integration(transport,cli,configPath){
  if(transport==='cli')return {transport,cli};
  const mcp={
    mcpServers:{'naalab-tdrive':{command:'/bin/sh',args:[cli,'live','mcp'],
      env:{NVA_ENABLE_COMMANDS:'0',NVA_EXPOSE_EXECUTE_TOOL:'0'}}}
  };
  let registration='use_host_tool';
  if(configPath){
    try {registration=register(configPath,mcp.mcpServers['naalab-tdrive']);}
    catch {registration='config_unavailable';}
  }
  return {transport,cli,mcp,registration,host_registration_verified:false};
}
