import { budgetStatus, countUsage } from './usage.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, writeFileSync, rmSync, lstatSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, isAbsolute } from 'node:path';
import { controlArgs } from './commands.js';
import { check, AgentError, safeState, fsdVersion } from './common.js';
export class Fleet {
  constructor({ auth, env = process.env, fetchImpl = fetch, run = promisify(execFile) }) { this.auth = auth; this.env = env; this.fetch = fetchImpl; this.run = run; }
  // Only GETs and the read-only fleet_status POST may be replayed.
  async #read(path,vin) {
    const session=this.auth.session?.();
    const checkBudget=()=>{
      if(this.auth.store)check(!budgetStatus(this.auth.store).reads_paused,'monthly_limit_paused','Use budget status and ask the owner before paid use.');
    };
    let rejected;
    for(let attempt=0;attempt<2;attempt++){
      checkBudget();
      const token=await this.auth.accessToken(rejected,session);
      checkBudget();
      const options=vin ? {method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({vins:[vin]})} : {headers:{authorization:'Bearer '+token}};
      let response;
      try {
        response=await this.fetch(this.auth.config().audience+path,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});
      } catch {
        countUsage(this.auth.store,'unknown');
        throw new AgentError(vin?'fleet_status_unavailable':'fleet_network_error');
      }
      countUsage(this.auth.store,response.status>=500?'server':path==='/api/1/vehicles'?'list':'data');
      if(response.status!==401)return response;
      await response.body?.cancel().catch(()=>{});
      rejected=token;
    }
    throw new AgentError('login_required','Tesla rejected the renewed access token. Check your connection.');
  }
  async get(path) {
    const response=await this.#read(path);
    if (path.includes('/vehicle_data?') && response.status===408) throw new AgentError('vehicle_offline');
    if (path.endsWith('/vehicle_data_cached') && [404,412].includes(response.status))
      throw new AgentError(response.status===404?'cache_missing':'cache_unsupported');
    check(response.ok, response.status === 429 ? 'rate_limited' : 'fleet_request_failed', 'Tesla read failed. Vehicle may be asleep/offline; this tool never wakes it automatically.');
    const data = await response.json(); return data.response;
  }
  async vehicles() {
    const rows = await this.get('/api/1/vehicles');
    check(Array.isArray(rows), 'invalid_fleet_response');
    return rows.map(v => ({ id: String(v.id_s || v.id), vin: v.vin, name: String(v.display_name || 'Vehicle').slice(0, 100), connectivity: v.state || 'unknown' })).filter(v => /^[A-Za-z0-9_-]{1,100}$/.test(v.id) && /^[A-HJ-NPR-Z0-9]{17}$/.test(v.vin));
  }
  async snapshot(vehicle, location = false) {
    check(/^[A-HJ-NPR-Z0-9]{17}$/.test(vehicle.vin), 'invalid_vehicle');
    const data = await this.get(`/api/1/vehicles/${vehicle.vin}/vehicle_data?endpoints=charge_state%3Bclimate_state%3Bvehicle_state%3Bvehicle_config${location ? '%3Bdrive_state%3Blocation_data' : ''}`);
    check(data && typeof data === 'object', 'invalid_fleet_response');
    const state=safeState(data,location);
    check(Object.values(state).some(v=>v!==null),'empty_vehicle_data');
    const config=data.vehicle_config;
    if(config) state.vehicle_config=Object.fromEntries(['car_type','trim_badging','exterior_color','wheel_type']
      .filter(k=>typeof config[k]==='string').map(k=>[k,config[k]]));
    return state;
  }
  async cachedSnapshot(vehicle) {
    check(/^[A-HJ-NPR-Z0-9]{17}$/.test(vehicle.vin), 'invalid_vehicle');
    const data=await this.get('/api/1/vehicles/'+vehicle.vin+'/vehicle_data_cached');
    check(data && typeof data==='object' && !Array.isArray(data),'invalid_fleet_response');
    const fields={
      charge_state:['battery_level','charge_energy_added','charging_state','charge_limit_soc','charger_power'],
      climate_state:['is_climate_on','inside_temp','outside_temp'],
      vehicle_state:['locked','odometer']
    };
    const state={},times={};
    for (const [group,keys] of Object.entries(fields)) {
      const block=data[group], at=block?.timestamp;
      if (!Number.isSafeInteger(at) || at<=0) continue;
      if (group==='vehicle_state') {
        const firmware=safeState({vehicle_state:block}).firmware;
        if(firmware){state.firmware=firmware;times.firmware=at;}
        state.fsd_version=fsdVersion(block) ?? fsdVersion(data);
        times.fsd_version=at;
      }
      for (const key of keys) {
        const value=block[key];
        if (key==='charging_state' ? typeof value!=='string' :
            ['locked','is_climate_on'].includes(key) ? typeof value!=='boolean' : !Number.isFinite(value)) continue;
        if (key==='battery_level' && (value<0 || value>100)) continue;
        if (['odometer','charge_energy_added'].includes(key) && value<0) continue;
        state[key]=value;
        times[key]=at;
      }
    }
    return {state,times};
  }
  async capability(vehicle) {
    const vin=vehicle.vin;
    check(/^[A-HJ-NPR-Z0-9]{17}$/.test(vin),'invalid_vehicle');
    const res=await this.#read('/api/1/vehicles/fleet_status',vin);
    check(res.ok,'fleet_status_unavailable');
    const data=(await res.json()).response;
    const required=data?.vehicle_info?.[vin]?.vehicle_command_protocol_required;
    check(typeof required==='boolean','unknown_command_protocol');
    const paired=Array.isArray(data.key_paired_vins) && data.key_paired_vins.includes(vin);
    check(!paired || !data.unpaired_vins?.includes(vin),'ambiguous_pairing');
    return {vehicle_id:vehicle.id,vin_tail:vin.slice(-6),signed_required:required,paired,
      method:required?'signed':'fleet_api',pairing_required:required && !paired};
  }
  commandReady(method) {
    check(this.env.NVA_ENABLE_COMMANDS === '1','commands_disabled');
    if (method!=='signed') return;
    for (const path of [this.env.NVA_CONTROL_BIN, this.env.NVA_COMMAND_KEY_FILE]) {
      check(path && isAbsolute(path), 'command_setup_required', 'Configure absolute paths for Tesla official tesla-control and your paired command private key.');
      let stat; try { stat = lstatSync(path); } catch { throw new AgentError('command_setup_required'); }
      check(stat.isFile() && !stat.isSymbolicLink(), 'invalid_command_file');
    }
    check((lstatSync(this.env.NVA_COMMAND_KEY_FILE).mode & 0o077) === 0, 'private_key_permissions');
  }
  async prepareCommand(vehicle,command) {
    this.commandReady();
    if (command==='navigate') return 'fleet_api';
    const status=await this.capability(vehicle);
    check(!status.pairing_required,'virtual_key_required');
    this.commandReady(status.method);
    if (status.method==='fleet_api' && ['trunk_open','frunk_open'].includes(command)) {
      // Legacy actuation can toggle. Do not actuate an open or unknown lid.
      const data=await this.get('/api/1/vehicles/'+vehicle.vin+'/vehicle_data?endpoints=vehicle_state');
      check(data?.vehicle_state?.[command==='trunk_open'?'rt':'ft']===0,'trunk_not_confirmed_closed');
    }
    return status.method;
  }
  async command(vehicle,command,value,method='signed',expires=Infinity,stops) {
    const {argv,endpoint,body,points}=controlArgs(command,value,stops);
    check(command!=='navigate' || method==='fleet_api','invalid_navigation_method');
    check(['signed','fleet_api'].includes(method),'unknown_command_protocol');
    this.commandReady(method);
    check(/^[A-HJ-NPR-Z0-9]{17}$/.test(vehicle.vin),'invalid_vehicle');
    const session=this.auth.session?.();
    let token=await this.auth.accessToken(undefined,session);
    check(Date.now()<expires,'request_expired');
    if (method==='fleet_api') {
      const payloads=points??[body];
      for(const [index,payload] of payloads.entries()){
        try {
          if(index>0)token=await this.auth.accessToken(undefined,session);
          check(Date.now()<expires,'request_expired');
          if(command==='navigate' && this.auth.store){
            const budget=budgetStatus(this.auth.store);
            check(budget.overage_approved || Math.round(budget.remaining_usd*1000)>=payloads.length-index,'monthly_limit_paused');
          }
          countUsage(this.auth.store,'command');
          const response=await this.fetch(this.auth.config().audience+'/api/1/vehicles/'+vehicle.vin+'/command/'+endpoint,{
            method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
            body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(15000)});
          check(response.ok && (await response.json()).response?.result===true,'command_result_unknown');
        } catch(error){
          if(!points)throw error;
          // The current POST may have reached the car. Never replay it or continue.
          const failure=new AgentError('command_result_unknown');
          failure.gpsAccepted=index;
          throw failure;
        }
      }
      return {accepted:true,simulated:false,method,...(command==='navigate'?{
        navigation_endpoint:endpoint,accepted_stops:stops.length,guidance_verified:false,waypoints_verified:false}:{})};
    }
    const directory = mkdtempSync(join(tmpdir(), 'nva-token-'));
    try {
      const file = join(directory, 'token'); writeFileSync(file, token, { mode: 0o600, flag: 'wx' });
      // No shell, token in a private temporary file, no credential values in argv.
      // Sanitize inherited Tesla/debug/env configuration before launching the helper.
      const env = Object.fromEntries(['PATH', 'HOME', 'SystemRoot', 'SSL_CERT_FILE', 'SSL_CERT_DIR'].filter(k => this.env[k]).map(k => [k, this.env[k]]));
      countUsage(this.auth.store,'command');
      await this.run(this.env.NVA_CONTROL_BIN, ['-vin', vehicle.vin, '-token-file', file, '-key-file', this.env.NVA_COMMAND_KEY_FILE, '-disable-session-cache', ...argv], { env, timeout: 45000, maxBuffer: 65536, windowsHide: true });
      return { accepted: true, simulated: false };
    } catch { throw new AgentError('command_result_unknown', 'Command may have been sent. Check the vehicle before deciding whether to issue a new request.'); }
    finally { rmSync(directory, { recursive: true, force: true }); }
  }
}
export class DemoFleet {
  commandReady() {}
  async vehicles() { return [{ id: 'demo-model3', vin: '5YJ3E1EA7KF000001', name: 'Demo Model 3', connectivity: 'online' },
    {id:'demo-modely',vin:'5YJYGDEE0MF000002',name:'Demo Model Y',connectivity:'online'}]; }
  async snapshot() { return { battery_level: 72, charging_state: 'Disconnected', locked: true, is_climate_on: false }; }
  async command() { return { accepted: true, simulated: true }; }
}
