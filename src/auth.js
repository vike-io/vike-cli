import {
  readFileSync, writeFileSync, mkdirSync, renameSync, openSync, closeSync, statSync, unlinkSync, existsSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { oauthPost, tokenFields } from './oauth.js';

const CONFIG_DIR = join(homedir(), '.vike');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');
const LOCK_FILE = join(CONFIG_DIR, 'refresh.lock');
const REFRESH_MARGIN_MS = 60_000;
const LOCK_STALE_MS = 20_000;     // longer than one refresh request may take (15 s)
const LOCK_WAIT_MS = 25_000;
const TOKEN_FIELDS = ['access_token', 'refresh_token', 'expires_at'];

export const NO_CREDENTIAL = 'Not signed in. Run `vike-data login` (opens the browser), or '
  + '`vike-data login --api-key <key>` / set VIKE_API_KEY (keys: https://vike.io/account?tab=api-keys)';
const SIGN_IN_AGAIN = 'The vike.io sign-in has expired or was revoked. Run `vike-data login` again.';

export function readConfig() {
  try { return JSON.parse(readFileSync(CONFIG_FILE, 'utf8')); } catch { return {}; }
}

// Temp file + rename, so another vike-data process never reads half a file.
function writeConfig(cfg) {
  mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  const tmp = `${CONFIG_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(cfg, null, 2), { mode: 0o600 });
  renameSync(tmp, CONFIG_FILE);
  return CONFIG_FILE;
}

// The client registration stays: the next browser login re-uses it instead of registering another.
function dropTokens(cfg) {
  for (const k of TOKEN_FIELDS) delete cfg.oauth?.[k];
}

export function getApiKey() {
  return process.env.VIKE_API_KEY || readConfig().api_key || null;
}

// One credential at a time: a saved key replaces a browser login and the other way round.
export function saveApiKey(apiKey) {
  const cfg = readConfig();
  dropTokens(cfg);
  return writeConfig({ ...cfg, api_key: apiKey, saved_at: new Date().toISOString() });
}

export function saveOAuth(oauth) {
  const cfg = readConfig();
  delete cfg.api_key;
  return writeConfig({ ...cfg, oauth, saved_at: new Date().toISOString() });
}

// Returns whether there was a credential to remove.
export function clearCredentials() {
  if (!existsSync(CONFIG_FILE)) return false;
  const cfg = readConfig();
  const had = Boolean(cfg.api_key || cfg.oauth?.refresh_token);
  delete cfg.api_key;
  dropTokens(cfg);
  writeConfig(cfg);
  return had;
}

export const mask = (v) => (v && v.length > 12 ? `${v.slice(0, 8)}...${v.slice(-4)}` : '***');

const oauthCredential = (o) => ({ type: 'oauth', value: o.access_token, source: 'config', expires_at: o.expires_at });
const fresh = (o) => Date.parse(o.expires_at) - Date.now() > REFRESH_MARGIN_MS;

// The credential in use, read only (no refresh): env key > saved key > browser login. null: none.
export function describeCredential() {
  if (process.env.VIKE_API_KEY) return { type: 'api_key', value: process.env.VIKE_API_KEY, source: 'env' };
  const cfg = readConfig();
  if (cfg.api_key) return { type: 'api_key', value: cfg.api_key, source: 'config' };
  if (cfg.oauth?.refresh_token) return oauthCredential(cfg.oauth);
  return null;
}

// The credential to send. A browser login's token is refreshed first when it expires within a minute, or when it is
// `stale`: the token a 401 just refused.
export async function getCredential({ stale } = {}) {
  const c = describeCredential();
  if (c?.type !== 'oauth' || (c.value !== stale && fresh(c))) return c;
  return oauthCredential(await refresh(stale));
}

export async function requireCredential(opts) {
  const c = await getCredential(opts);
  if (!c) throw new Error(NO_CREDENTIAL);
  return c;
}

export function authHeaders(c) {
  return c.type === 'oauth' ? { Authorization: `Bearer ${c.value}` } : { 'X-API-KEY': c.value };
}

// Refresh tokens rotate, and the server revokes the whole sign-in when a rotated one is sent again. So one process
// refreshes at a time (a lock file), each re-reads the config first (another may have just saved a new token), and a
// refused refresh reads it once more before giving up.
async function refresh(stale) {
  return withLock(async () => {
    let refused;
    for (let attempt = 0; attempt < 2; attempt++) {
      const o = readConfig().oauth;
      if (!o?.refresh_token || o.refresh_token === refused) break;
      if (o.access_token !== stale && fresh(o)) return o;
      try {
        const t = await oauthPost('/oauth/token', {
          grant_type: 'refresh_token', refresh_token: o.refresh_token,
          client_id: o.client_id, client_secret: o.client_secret,
        });
        const next = { ...o, ...tokenFields(t, o.refresh_token) };
        writeConfig({ ...readConfig(), oauth: next });
        return next;
      } catch (err) {
        if (!err.oauthError) throw err;      // vike.io unreachable: no reason to sign in again
        refused = o.refresh_token;
      }
    }
    throw new Error(SIGN_IN_AGAIN);
  });
}

async function withLock(fn) {
  let held = false;
  for (const end = Date.now() + LOCK_WAIT_MS; !held && Date.now() < end;) {
    try {
      closeSync(openSync(LOCK_FILE, 'wx'));
      held = true;
    } catch (err) {
      if (err.code !== 'EEXIST') break;      // no lock possible here: refresh without it
      try {
        if (Date.now() - statSync(LOCK_FILE).mtimeMs > LOCK_STALE_MS) unlinkSync(LOCK_FILE);   // its process died
      } catch { /* released meanwhile */ }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  try {
    return await fn();
  } finally {
    if (held) try { unlinkSync(LOCK_FILE); } catch { /* removed as stale */ }
  }
}

export function getEndpoint() {
  return process.env.VIKE_MCP_URL || 'https://data.vike.io/mcp';
}
