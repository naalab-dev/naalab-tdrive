// Shared by the VM and the generated personal Pages worker.
export const radarModels=['Model 3','Model Y','Model S','Model X','Cybertruck','Roadster','Semi'];
export const specKeys=['model','year','trim','color','wheels','plant','market','country'];
export function cleanSpecs(input) {
  const out={};
  for(const key of specKeys){
    const v=input?.[key];
    if(typeof v!=='string')continue;
    const s=v.trim();
    if(key==='model' ? radarModels.includes(s)
      : key==='year' ? /^20\d\d$/.test(s) && +s>=2008 && +s<=new Date().getUTCFullYear()+1
      : key==='country'||key==='market' ? /^[A-Z]{2}$/.test(s)
      : /^[\p{L}\p{N} ._()+/\-]{1,60}$/u.test(s) && !/[A-HJ-NPR-Z0-9]{11}\d{6}/i.test(s)){
      out[key]=s;
    }
  }
  return out;
}
export function teslaSpecs(config,vin) {
  const code=typeof config?.car_type==='string'?config.car_type.toLowerCase().replace(/[ _-]/g,''):'';
  const model=radarModels.find(m=>m.toLowerCase().replace(' ','')===code) ??
    (/^(5YJ|7SA|LRW|XP7)[3SYX]/.test(vin)?'Model '+vin[3]:undefined);
  const plant={F:'Fremont',A:'Austin',B:'Berlin',C:'Shanghai'}[vin[10]];
  const yearIndex='ABCDEFGHJKLMNPRSTVWXY123456789'.indexOf(vin[9]);
  // The year code is a production year at some plants, never proof of model year.
  const year=plant && yearIndex>=0 ? String(2010+yearIndex) : undefined;
  return cleanSpecs({model,year,plant,trim:config?.trim_badging,color:config?.exterior_color,wheels:config?.wheel_type});
}
