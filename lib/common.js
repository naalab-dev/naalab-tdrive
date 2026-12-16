import { createHash } from 'node:crypto';
export class AgentError extends Error {
  constructor(code, message = code) { super(message); this.code = code; }
}
export function check(ok, code, message) { if (!ok) throw new AgentError(code, message); }
export const digest = value => createHash('sha256').update(value).digest('hex');
export function identifier(value) { check(typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value), 'invalid_identifier'); return value; }
export function limitValue(value = 50) { check(Number.isInteger(value) && value >= 1 && value <= 1000, 'invalid_limit'); return value; }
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
  return Object.fromEntries(['latitude','longitude','charge_energy_added','battery_level', 'charging_state', 'charge_limit_soc', 'charger_power', 'locked', 'is_climate_on', 'inside_temp', 'outside_temp', 'odometer'].filter(k => Object.hasOwn(state, k) && (state[k] === null || ['string', 'boolean', 'number'].includes(typeof state[k]))).map(k => [k, state[k]]));
}
export function failure(error) {
  if (error instanceof AgentError) return { error: error.code, message: error.message };
  return { error: 'internal_error', message: 'Operation failed. Raw errors are withheld to avoid leaking credentials.' };
}
