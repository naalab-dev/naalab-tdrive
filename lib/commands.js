import {navigationBody} from './navigation.js';
import {check} from './common.js';

export const commands=Object.freeze({
  navigate:null,door_lock:'lock',auto_conditioning_start:'climate-on',auto_conditioning_stop:'climate-off',
  charge_start:'charging-start',charge_stop:'charging-stop',door_unlock:'unlock',
  set_temps:'climate-set-temp',set_charge_limit:'charging-set-limit',
  trunk_open:'trunk-open',frunk_open:'frunk-open',window_vent:'windows-vent'
});
export const accessCommand=name=>['door_unlock','trunk_open','frunk_open','window_vent'].includes(name);
// Newly added commands require review before joining this explicit list.
export const directCommand=name=>['door_lock','auto_conditioning_start','auto_conditioning_stop',
  'charge_start','charge_stop','set_temps','set_charge_limit','navigate'].includes(name);
export function controlArgs(command,value,stops) {
  if(command==='navigate') {
    check(value===undefined,'unexpected_command_value');
    return navigationBody(stops);
  }
  check(stops===undefined,'unexpected_route');
  check(Object.hasOwn(commands,command),'unsupported_command');
  const argv=[commands[command]];
  let body={}, endpoint=command;
  if (command==='set_temps') {
    check(Number.isFinite(value) && value>=15 && value<=28 && Number.isInteger(value*2),'temperature_15_to_28_step_half');
    argv.push(value+'C');
    body={driver_temp:value,passenger_temp:value};
  } else if (command==='set_charge_limit') {
    check(Number.isInteger(value) && value>=50 && value<=100,'charge_limit_50_to_100');
    argv.push(String(value));
    body={percent:value};
  } else {
    check(value===undefined,'unexpected_command_value');
    if (command==='window_vent') {
      endpoint='window_control';
      body={command:'vent'};
    }
    if (command==='trunk_open' || command==='frunk_open') {
      endpoint='actuate_trunk';
      body={which_trunk:command==='trunk_open'?'rear':'front'};
    }
  }
  return {argv,body,endpoint};
}
