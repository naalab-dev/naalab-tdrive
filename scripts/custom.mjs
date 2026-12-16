import {randomUUID} from 'node:crypto';
import {renameSync,lstatSync, mkdirSync, readFileSync,writeFileSync,openSync,closeSync,constants,fstatSync} from 'node:fs';
import {join} from 'node:path';
import {check,digest,AgentError} from '../lib/common.js';

const defaults={version:1,name:null,theme:'auto',accent:'#087c66',width:484,
  layout:['stats','health','charts','history','usage','location'],charts:[],logo:false};
const stat=p=>lstatSync(p,{throwIfNoEntry:false});
function directory(path){
  const info=stat(path);
  check(info?.isDirectory() && info.uid===process.getuid() && !(info.mode&0o022),'unsafe_custom_directory');
}
function read(path,limit){
  check(stat(path)?.isFile(),'invalid_custom_file');
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const info=fstatSync(fd);
    check(info.isFile() && info.uid===process.getuid() && info.nlink===1 && !(info.mode&0o022) &&
      info.size<=limit,'unsafe_custom_file');
    return readFileSync(fd);
  } finally {closeSync(fd);}
}
function subset(values,allowed){
  return Array.isArray(values) && new Set(values).size===values.length && values.every(v=>allowed.includes(v));
}
export function custom(root,init=false){
  const dir=join(root,'custom'),file=join(dir,'pages.json'),assets=join(dir,'assets');
  if(init && !stat(dir)) mkdirSync(dir,{mode:0o700});
  if(!stat(dir)) return {file,enabled:false,settings:defaults,revision:'default'};
  directory(dir);
  if(init){
    if(!stat(assets)) mkdirSync(assets,{mode:0o700});
    directory(assets);
    if(!stat(file)) writeFileSync(file,JSON.stringify(defaults,null,2)+'\n',{mode:0o600,flag:'wx'});
  }
  const raw=read(file,8192);
  let input;
  try {input=JSON.parse(raw.toString('utf8'));}catch{throw new AgentError('invalid_custom_json');}
  check(input?.version===1 && Object.keys(input).every(k=>Object.hasOwn(defaults,k)),'invalid_custom_schema');
  const settings={...defaults,...input};
  // Recognize the previous starter theme even after a display name change.
  if(input.theme==='light' && input.accent==='#086858' && input.width===484 &&
      JSON.stringify(input.layout)==='["usage","stats","health","charts","location","history"]'){
    settings.theme=defaults.theme;
    settings.accent=defaults.accent;
    settings.layout=defaults.layout;
  }
  const {name,theme,accent,width,layout,charts,logo}=settings;
  if(name!==null) validateName(name);
  check(['light','dark','auto'].includes(theme) && typeof accent==='string' && /^#[a-f0-9]{6}$/i.test(accent)
    && Number.isInteger(width) && width>=400 && width<=1100,'invalid_custom_theme');
  check(subset(layout,defaults.layout) && layout.length===defaults.layout.length,'invalid_custom_layout');
  check(subset(charts,['battery','distance','odometer']),'invalid_custom_charts');
  check(typeof logo==='boolean','invalid_custom_logo');
  if(logo){
    directory(assets);
    const png=read(join(assets,'logo.png'),65536);
    check(png.length>=45 && png.subarray(0,16).toString('hex')==='89504e470d0a1a0a0000000d49484452' &&
      [16,20].every(pos=>png.readUInt32BE(pos)>0 && png.readUInt32BE(pos)<=1024) &&
      png.subarray(-12).toString('hex')==='0000000049454e44ae426082','invalid_custom_logo');
    settings.logo=png.toString('base64');
  }
  return {file,enabled:true,settings,revision:digest(JSON.stringify(settings)).slice(0,24)};
}
function validateName(name){
  check(typeof name==='string' && name===name.trim() && /^[\p{L}\p{N}\p{M} .·_’'()-]{1,42}$/u.test(name)
    && /[\p{L}\p{N}]/u.test(name),'invalid_custom_name');
}
export function setName(root,name){
  validateName(name);
  const {file}=custom(root,true);
  const input=JSON.parse(read(file,8192).toString('utf8'));
  const text=JSON.stringify({...input,name},null,2)+'\n';
  check(Buffer.byteLength(text)<=8192,'unsafe_custom_file');
  const tmp=file+'.'+randomUUID();
  writeFileSync(tmp,text,{flag:'wx',mode:0o600});
  renameSync(tmp,file);
  return custom(root);
}
export function customizeScreen(screen,{settings}){
  const {name,theme,width,accent}=settings;
  const media='@media (prefers-color-scheme: dark)';
  const mode=theme==='auto'?media:theme==='dark'?'@media all':'@media not all';
  const css=`:root{--width:${width}px}`+(accent===defaults.accent?'':`:root{--accent:${accent}}`);
  return screen.replace(media,mode).replaceAll('GARAGE_NAME',()=>name??(screen.includes('lang="en"')?'My Garage':'내 차고'))
    .replace('</style>',()=>css+'</style>');
}
