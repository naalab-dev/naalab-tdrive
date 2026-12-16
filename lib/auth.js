import {cancelPlans} from './reservations.js';
import { randomBytes } from 'node:crypto';
import { check, digest, AgentError } from './common.js';
export const bases = Object.freeze({ na: 'https://fleet-api.prd.na.vn.cloud.tesla.com', eu: 'https://fleet-api.prd.eu.vn.cloud.tesla.com' });
const tokenEndpoint = 'https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/token';
export class Auth {
  constructor(store, env = process.env, fetchImpl = fetch) { this.store = store; this.env = env; this.fetch = fetchImpl; }
  config() {
    const mobile = this.store.getSecret('mobile_app');
    if (mobile) return mobile;
    const { NVA_CLIENT_ID: client_id, NVA_CLIENT_SECRET: client_secret, NVA_REDIRECT_URI: redirect_uri, NVA_REGION: region = 'na' } = this.env;
    check(client_id && client_secret && redirect_uri && bases[region], 'auth_configuration_required', 'Set client ID, client secret, registered redirect URI and region (na/eu) using host secrets.');
    let url; try { url = new URL(redirect_uri); } catch { throw new AgentError('invalid_redirect_uri'); }
    check(url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash, 'invalid_redirect_uri');
    return { client_id, client_secret, redirect_uri, audience: bases[region] };
  }
  binding() { const c = this.config(); return digest(JSON.stringify([c.client_id, c.redirect_uri, c.audience])); }
  start() {
    check(!this.store.getSecret('mobile_app'), 'use_mobile_start_or_logout');
    const c = this.config(), state = randomBytes(32).toString('base64url');
    this.store.setSecret('oauth_pending', { state, binding: this.binding(), expires: this.store.now() + 600000 });
    const scope = ['openid', 'offline_access', 'vehicle_device_data'];
    if (this.env.NVA_ENABLE_COMMANDS === '1') scope.push('vehicle_cmds', 'vehicle_charging_cmds');
    const url = new URL('https://auth.tesla.com/oauth2/v3/authorize');
    url.search = new URLSearchParams({ response_type: 'code', client_id: c.client_id, redirect_uri: c.redirect_uri, scope: scope.join(' '), state, nonce: randomBytes(24).toString('base64url') }).toString();
    return { authorization_url: url.toString(), expires_in_seconds: 600, next: 'User completes login in their browser. Supply the full callback URL using secret stdin to auth complete, not in AI chat.' };
  }
  async exchange(fields) {
    let response;
    try { response = await this.fetch(tokenEndpoint, { method: 'POST', body: new URLSearchParams(fields), headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'error', signal: AbortSignal.timeout(15000) }); }
    catch { throw new AgentError('oauth_network_error', 'Token request failed. Do not expose callback URLs or tokens when reporting errors.'); }
    check(response.ok, 'oauth_exchange_failed', 'Tesla rejected the token request; reauthorize if needed.');
    let data; try { data = await response.json(); } catch { throw new AgentError('invalid_token_response'); }
    check(typeof data.access_token === 'string' && data.access_token.length > 0 && typeof data.refresh_token === 'string' && data.refresh_token.length > 0 && Number.isFinite(data.expires_in) && data.expires_in > 0, 'invalid_token_response');
    return { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: this.store.now() + data.expires_in * 1000, binding: this.binding() };
  }
  async complete(callback) {
    check(this.store.lock('oauth'), 'auth_busy', 'Another authentication process is running.');
    try {
      const c = this.config(), pending = this.store.getSecret('oauth_pending');
      check(pending && pending.expires > this.store.now() && pending.binding === this.binding(), 'oauth_state_expired');
      let url; try { url = new URL(callback.trim()); } catch { throw new AgentError('invalid_callback'); }
      const expected = new URL(c.redirect_uri);
      check(url.origin === expected.origin && url.pathname === expected.pathname && !url.hash && !url.username && !url.password, 'callback_mismatch');
      check(url.searchParams.getAll('state').length === 1 && url.searchParams.get('state') === pending.state && url.searchParams.getAll('code').length === 1 && url.searchParams.get('code'), 'oauth_state_mismatch');
      // Consume before sending a one-time authorization code; retries require a new flow.
      this.store.deleteSecret('oauth_pending');
      const token = await this.exchange({ ...c, grant_type: 'authorization_code', code: url.searchParams.get('code') });
      cancelPlans(this.store);
      this.store.db.exec("UPDATE requests SET status='cancelled' WHERE status='pending'");
      this.store.setMeta('usage_decision',null);
      this.store.setMeta('usage_delivered',null);
      this.store.setSecret('tokens', token);
      return { connected: true, expires_at: token.expires_at };
    } finally { this.store.unlock('oauth'); }
  }
  async accessToken() {
    let token = this.store.getSecret('tokens');
    check(token && token.binding === this.binding(), 'login_required', 'Complete Tesla OAuth for this app and region first.');
    if (token.expires_at > this.store.now() + 60000) return token.access_token;
    check(this.store.lock('oauth'), 'auth_busy', 'Another process is refreshing the token; retry the read shortly.');
    try {
      token = this.store.getSecret('tokens');
      if (token.expires_at > this.store.now() + 60000) return token.access_token;
      const refreshed = await this.exchange({ grant_type: 'refresh_token', client_id: this.config().client_id, refresh_token: token.refresh_token });
      this.store.setSecret('tokens', refreshed);
      return refreshed.access_token;
    } finally { this.store.unlock('oauth'); }
  }
  status() { const t = this.store.getSecret('tokens'); return { connected: !!t && t.binding === this.binding(), expires_at: t?.expires_at || null }; }
  logout() {
    check(this.store.lock('oauth'), 'auth_busy');
    try { cancelPlans(this.store); this.store.setMeta('schedule',null); this.store.setMeta('usage_decision',null); this.store.setMeta('usage_delivered',null); this.store.setMeta('selected_vehicle',null); this.store.db.exec("DELETE FROM meta WHERE key LIKE 'uploaded:%'"); this.store.deleteSecret('mobile_app'); this.store.deleteSecret('mobile_pending'); this.store.deleteSecret('tokens'); this.store.deleteSecret('oauth_pending'); }
    finally { this.store.unlock('oauth'); }
    return { locally_disconnected: true, note: 'This deletes local tokens. Revoke app consent in Tesla to revoke access at the source.' };
  }
}
