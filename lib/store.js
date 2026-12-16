import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync, lstatSync, openSync, closeSync, constants } from 'node:fs';
import { resolve, join } from 'node:path';
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { check, AgentError } from './common.js';
export function openSealed(vaultKey,key,value) {
  check(vaultKey, 'vault_key_required');
  try {
    const obj = JSON.parse(value), cipher = createDecipheriv('aes-256-gcm', vaultKey, Buffer.from(obj.iv, 'base64'));
    cipher.setAAD(Buffer.from(key)); cipher.setAuthTag(Buffer.from(obj.tag, 'base64'));
    return JSON.parse(Buffer.concat([cipher.update(Buffer.from(obj.data, 'base64')), cipher.final()]).toString('utf8'));
  } catch { throw new AgentError('vault_unlock_failed', 'Wrong key or damaged encrypted credential store.'); }
}

export class Store {
  constructor({ directory, key, demo = false, now = Date.now }) {
    this.directory = resolve(directory); this.demo = demo; this.now = now;
    mkdirSync(this.directory, { recursive: true, mode: 0o700 });
    check(!lstatSync(this.directory).isSymbolicLink(), 'symlink_data_directory');
    chmodSync(this.directory, 0o700);
    this.key = key ? Buffer.from(key, 'base64') : null;
    check(!this.key || (this.key.length === 32 && this.key.toString('base64') === key), 'invalid_vault_key', 'NVA_VAULT_KEY must be a canonical base64-encoded 32-byte key.');
    const filename = join(this.directory, 'agent.sqlite');
    const fd = openSync(filename, constants.O_CREAT | constants.O_RDWR | constants.O_NOFOLLOW, 0o600); closeSync(fd); chmodSync(filename, 0o600);
    this.db = new DatabaseSync(filename);
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE;
      CREATE TABLE IF NOT EXISTS api_counts (month TEXT, category TEXT, total INTEGER NOT NULL, started INTEGER NOT NULL, PRIMARY KEY(month,category));
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS secrets (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS vehicles (id TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS logs (id INTEGER PRIMARY KEY, vehicle_id TEXT NOT NULL, at INTEGER NOT NULL, value TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS logs_vehicle_at ON logs(vehicle_id, at DESC);
      CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, idem TEXT UNIQUE NOT NULL, vehicle_id TEXT NOT NULL, command TEXT NOT NULL, fingerprint TEXT NOT NULL, status TEXT NOT NULL, expires INTEGER NOT NULL, result TEXT);
      CREATE TABLE IF NOT EXISTS command_details (id TEXT PRIMARY KEY, details TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS locks (name TEXT PRIMARY KEY, until INTEGER NOT NULL);
    `);
    try {
      const mode = this.getMeta('mode');
      check(!mode || mode === (demo ? 'demo' : 'live'), 'database_mode_mismatch');
      this.setMeta('mode', demo ? 'demo' : 'live');
      if (this.key) {
        const sentinel = this.getSecret('sentinel');
        if (!sentinel) this.setSecret('sentinel', { ok: true });
      }
      // Retain legacy records, but prevent an older CLI from resuming retired plans after rollback.
      if (this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='reservations'").get()) {
        this.db.exec("UPDATE reservations SET status='cancelled',next_at=NULL WHERE status IN ('active','pending','paused')");
      }
    } catch (error) { this.db.close(); throw error; }
  }
  getMeta(key) { const row = this.db.prepare('SELECT value FROM meta WHERE key=?').get(key); return row ? JSON.parse(row.value) : null; }
  setMeta(key, value) { this.db.prepare('INSERT OR REPLACE INTO meta VALUES (?,?)').run(key, JSON.stringify(value)); }
  seal(key, value) {
    check(this.key, 'vault_key_required', 'Supply NVA_VAULT_KEY through the host secret store.');
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(key));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
    return JSON.stringify({ iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: encrypted.toString('base64') });
  }
  open(key, value) { return openSealed(this.key,key,value); }
  getSecret(key) { const row = this.db.prepare('SELECT value FROM secrets WHERE key=?').get(key); return row ? this.open(key, row.value) : null; }
  setSecret(key, value) { this.db.prepare('INSERT OR REPLACE INTO secrets VALUES (?,?)').run(key, this.seal(key, value)); }
  deleteSecret(key) { this.db.prepare('DELETE FROM secrets WHERE key=?').run(key); }
  lock(name, duration = 60000) {
    return this.db.prepare('INSERT INTO locks VALUES (?,?) ON CONFLICT(name) DO UPDATE SET until=excluded.until WHERE locks.until<?').run(name, this.now() + duration, this.now()).changes === 1;
  }
  unlock(name) { this.db.prepare('DELETE FROM locks WHERE name=?').run(name); }
  vehicleCode(id) {
    return createHmac('sha256',this.key ?? 'demo').update('pages-vehicle:' + id).digest('hex').slice(0,24);
  }
  vehicles() { return this.db.prepare('SELECT value FROM vehicles ORDER BY id').all().map(r => JSON.parse(r.value)); }
  vehicle(id) { const row = this.db.prepare('SELECT value FROM vehicles WHERE id=?').get(id); return row ? JSON.parse(row.value) : null; }
  putVehicle(v) { this.db.prepare('INSERT OR REPLACE INTO vehicles VALUES (?,?)').run(v.id, JSON.stringify(v)); }
  replaceVehicles(vehicles) {
    this.db.exec('BEGIN IMMEDIATE');
    try { this.db.exec('DELETE FROM vehicles'); for (const v of vehicles) this.putVehicle(v); this.db.exec('COMMIT'); }
    catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  appendLog(id, state, at=this.now()) { this.db.prepare('INSERT INTO logs(vehicle_id,at,value) VALUES (?,?,?)').run(id, at, JSON.stringify(state)); }
  logs(id, limit) { return this.db.prepare('SELECT id,at,value FROM logs WHERE vehicle_id=? ORDER BY at DESC,id DESC LIMIT ?').all(id, limit).map(({ at, value }) => ({ at, state: JSON.parse(value) })); }
  request(id) { return this.db.prepare('SELECT * FROM requests WHERE id=?').get(id) || null; }
  close() { try { this.db.close(); } finally { this.key?.fill(0); } }
}
