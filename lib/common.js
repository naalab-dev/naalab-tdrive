import { createHash } from 'node:crypto';
export class AgentError extends Error {
  constructor(code, message = code) { super(message); this.code = code; }
}
export function check(ok, code, message) { if (!ok) throw new AgentError(code, message); }
export const digest = value => createHash('sha256').update(value).digest('hex');
export function identifier(value) { check(typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value), 'invalid_identifier'); return value; }
export function limitValue(value = 50) { check(Number.isInteger(value) && value >= 1 && value <= 1000, 'invalid_limit'); return value; }
// Only explicitly named self-driving fields. car_version is vehicle firmware.
export function fsdVersion(block) {
  for (const key of ['self_driving_software_version','SelfDrivingSoftwareVersion','fsd_version','fsd_software_version','full_self_driving_version']) {
    const v=block?.[key];
    if (typeof v==='string' && /^v?\d{1,3}(?:\.\d{1,4}){1,5}$/i.test(v.trim())) return v.trim();
  }
  return null;
}
export function safeState(value, location = false) {
  const state = { ...value?.charge_state, ...value?.climate_state, ...value?.vehicle_state, ...value };
  const drive = value?.location_data ?? value?.drive_state ?? value;
  const {latitude,longitude} = drive || {};
  if (location && Number.isFinite(latitude) && Math.abs(latitude)<=90 && Number.isFinite(longitude) && Math.abs(longitude)<=180) {
    state.latitude = latitude;
    state.longitude = longitude;
  } else {
    delete state.latitude;
    delete state.longitude;
  }
  const firmware=value?.vehicle_state?.car_version ?? value?.car_version ?? value?.firmware;
  const version=typeof firmware==='string'?firmware.split(' ')[0]:'';
  if (/^\d{4}(?:\.\d{1,4}){1,4}$/.test(version)) state.firmware=version;
  else delete state.firmware;
  const fsd=fsdVersion(value?.vehicle_state) ?? fsdVersion(value);
  if (fsd || Object.hasOwn(state,'fsd_version')) state.fsd_version=fsd;
  return Object.fromEntries(['firmware','fsd_version','latitude','longitude','charge_energy_added','battery_level', 'charging_state', 'charge_limit_soc', 'charger_power', 'locked', 'is_climate_on', 'inside_temp', 'outside_temp', 'odometer'].filter(k => Object.hasOwn(state, k) && (state[k] === null || ['string', 'boolean', 'number'].includes(typeof state[k]))).map(k => [k, state[k]]));
}
export function failure(error) {
  if (error instanceof AgentError) return { error: error.code, message: error.message };
  return { error: 'internal_error', message: 'Operation failed. Raw errors are withheld to avoid leaking credentials.' };
}
