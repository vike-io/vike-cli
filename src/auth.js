import {
  readFileSync, writeFileSync, mkdirSync, renameSync, openSync, closeSync, statSync, unlinkSync, existsSync,
  rmSync, linkSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { URL } from 'node:url';
import { oauthPost, tokenFields } from './oauth.js';
import { readPackageVersion } from './util.js';

const CONFIG_DIR = join(homedir(), '.vike');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');
const LOCK_FILE = join(CONFIG_DIR, 'refresh.lock');
const REFRESH_MARGIN_MS = 60_000;
const LOCK_STALE_MS = 20_000;     // longer than one refresh request may take (15 s)
const LOCK_WAIT_MS = 25_000;
const TOKEN_FIELDS = ['access_token', 'refresh_token', 'expires_at'];
const ANON_SOURCE = /^[a-z0-9-]{1,40}$/;
const USER_AGENT = `vike-cli/${readPackageVersion()}`;
export const ANON_EXIT_CODE = 3;

export const NO_CREDENTIAL = 'Not signed in. Run `vike-data login` (opens the browser), or '
  + '`vike-data login --api-key <key>` / set VIKE_API_KEY (keys: https://vike.io/account?tab=api-keys)';
const SIGN_IN_AGAIN = 'The vike.io sign-in has expired or was revoked. Run `vike-data login` again.';

// Windows: an antivirus or indexer can hold the file for a moment.
const BUSY = new Set(['EPERM', 'EBUSY', 'EACCES']);
const BUSY_TRIES = 3;
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function retryBusy(fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return fn();
    } catch (err) {
      if (!BUSY.has(err.code) || attempt === BUSY_TRIES) throw err;
      pause(50);
    }
  }
}

// Only a missing file is an empty config: any other failure throws, so no later write replaces a file holding the
// client secret and refresh token that could not be read.
export function readConfig() {
  let text;
  try {
    text = retryBusy(() => readFileSync(CONFIG_FILE, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw new Error(`config unreadable at ${CONFIG_FILE} (${err.code ?? err.message})`);
  }
  try {
    const cfg = JSON.parse(text);
    if (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) return cfg;
  } catch { /* the parser's message quotes the file, tokens included: not shown */ }
  throw new Error(`config unreadable at ${CONFIG_FILE} (not a JSON object): fix or delete it, then run \`vike-data login\``);
}

// Temp file + rename, so another vike-data process never reads half a file. A rename that keeps failing falls back
// to writing in place: a rotated refresh token must reach disk (the server revokes the whole sign-in when the old
// one is sent again).
function writeConfig(cfg) {
  mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  const text = JSON.stringify(cfg, null, 2);
  const tmp = `${CONFIG_FILE}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, text, { mode: 0o600 });
    try {
      retryBusy(() => renameSync(tmp, CONFIG_FILE));
    } catch {
      writeFileSync(CONFIG_FILE, text, { mode: 0o600 });
    }
    return CONFIG_FILE;
  } finally {
    try { rmSync(tmp, { force: true }); } catch { /* a leftover temp file is harmless */ }
  }
}

// The client registration stays: the next browser login re-uses it instead of registering another.
function dropTokens(cfg) {
  for (const k of TOKEN_FIELDS) delete cfg.oauth?.[k];
}

function dropAnon(cfg) {
  delete cfg.anon_token;
  delete cfg.anon_remaining;
}

export function getApiKey() {
  return process.env.VIKE_API_KEY || readConfig().api_key || null;
}

// One credential at a time: a saved key replaces a browser login and the other way round; either replaces an
// anonymous token.
export function saveApiKey(apiKey) {
  const cfg = readConfig();
  dropTokens(cfg);
  dropAnon(cfg);
  return writeConfig({ ...cfg, api_key: apiKey, saved_at: new Date().toISOString() });
}

export function saveOAuth(oauth) {
  const cfg = readConfig();
  delete cfg.api_key;
  dropAnon(cfg);
  return writeConfig({ ...cfg, oauth, saved_at: new Date().toISOString() });
}

const today = () => new Date().toISOString().slice(0, 10);     // the anonymous limit resets at 00:00 UTC

// What the server said an anonymous token has left today, for whoami. Re-read just before the write, so it never
// lands over a login saved meanwhile.
export function saveAnonRemaining(token, left) {
  const cfg = readConfig();
  if (cfg.anon_token !== token || !Number.isFinite(left)) return;
  writeConfig({ ...cfg, anon_remaining: { left, day: today() } });
}

// Returns whether there was a credential to remove.
export function clearCredentials() {
  if (!existsSync(CONFIG_FILE)) return false;
  const cfg = readConfig();
  const had = Boolean(cfg.api_key || cfg.oauth?.refresh_token || cfg.anon_token);
  delete cfg.api_key;
  dropTokens(cfg);
  dropAnon(cfg);
  writeConfig(cfg);
  return had;
}

export const mask = (v) => (v && v.length > 12 ? `${v.slice(0, 8)}...${v.slice(-4)}` : '***');

const oauthCredential = (o) => ({ type: 'oauth', value: o.access_token, source: 'config', expires_at: o.expires_at });
// An unknown expiry counts as fresh: the token is used, and a 401 refreshes it.
const fresh = (o) => {
  const expires = Date.parse(o.expires_at);
  return Number.isNaN(expires) || expires - Date.now() > REFRESH_MARGIN_MS;
};

// The credential in use, read only (no refresh): env key > saved key > browser login > anonymous token. null: none.
export function describeCredential() {
  if (process.env.VIKE_API_KEY) return { type: 'api_key', value: process.env.VIKE_API_KEY, source: 'env' };
  const cfg = readConfig();
  if (cfg.api_key) return { type: 'api_key', value: cfg.api_key, source: 'config' };
  if (cfg.oauth?.refresh_token) return oauthCredential(cfg.oauth);
  if (cfg.anon_token) {
    const r = cfg.anon_remaining;
    return { type: 'anon', value: cfg.anon_token, source: 'config', remaining_today: r?.day === today() ? r.left : undefined };
  }
  return null;
}

// The credential to send. A browser login's token is refreshed first when it expires within a minute, or when it is
// `stale`: the token a 401 just refused.
export async function getCredential({ stale } = {}) {
  const c = describeCredential();
  if (c?.type !== 'oauth' || (c.value !== stale && fresh(c))) return c;
  return oauthCredential(await refresh(stale));
}

// No credential at all, or an anonymous token a 401 just refused (`stale`): a new free anonymous token, unless
// VIKE_NO_ANON=1.
export async function requireCredential(opts) {
  const c = await getCredential(opts);
  if (c && !(c.type === 'anon' && c.value === opts?.stale)) return c;
  if (process.env.VIKE_NO_ANON === '1') throw new Error(NO_CREDENTIAL);
  return { type: 'anon', value: await createAnon(opts?.stale), source: 'config' };
}

// A key and an anonymous token go in X-API-KEY, a browser login's token as a bearer.
export function authHeaders(c) {
  return c.type === 'oauth' ? { Authorization: `Bearer ${c.value}` } : { 'X-API-KEY': c.value };
}

// A refusal of an anonymous token (its daily limit, the global cap, a tool it may not call, no new token for this
// address): the HTTP body, a tool result's `structuredContent` (isError: how the MCP server refuses a tool), or a
// JSON-RPC error's `data` (older servers). An error with the server's own text and exit code 3, never retried. null for
// any other answer.
export function anonRefusal(body) {
  const tool = body?.result?.isError ? body.result.structuredContent : undefined;
  const e = [body, tool, body?.error?.data].find((x) => typeof x?.error === 'string' && x.error.startsWith('anon_'));
  return e ? Object.assign(new Error(e.message ?? e.error), { exitCode: ANON_EXIT_CODE }) : null;
}

// POST /v1/anon, saved like any credential. Under the lock, so commands started together share one token instead of
// each spending one of the address's few new tokens a day. `stale` (refused with 401) is dropped first, so a failed
// creation does not leave it behind; one another process saved meanwhile is used as is.
async function createAnon(stale) {
  mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });     // the lock file lives there
  return withLock(async () => {
    const cfg = readConfig();
    if (cfg.anon_token && cfg.anon_token !== stale) return cfg.anon_token;
    if (cfg.anon_token) {
      dropAnon(cfg);
      writeConfig(cfg);
    }
    const tag = process.env.VIKE_ANON_SOURCE;      // a skill pack tags its users; a malformed tag counts as the CLI
    let resp;
    try {
      resp = await fetch(new URL('/v1/anon', getEndpoint()).href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
        body: JSON.stringify({ source: ANON_SOURCE.test(tag ?? '') ? tag : 'cli' }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new Error(`${NO_CREDENTIAL} (no free anonymous token: ${err.message})`);
    }
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok || typeof body.token !== 'string') {
      throw anonRefusal(body) ?? new Error(`${NO_CREDENTIAL} (no free anonymous token: HTTP ${resp.status})`);
    }
    writeConfig({ ...readConfig(), anon_token: body.token });
    process.stderr.write(`Using a free anonymous token (${body.daily_limit ?? 50} requests a day). `
      + 'Run `vike-data login` for 400 a day.\n');
    return body.token;
  });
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

// No refresh without the lock: on timeout it throws rather than risk a replay that ends the sign-in.
async function withLock(fn) {
  for (const end = Date.now() + LOCK_WAIT_MS; ;) {
    try {
      closeSync(openSync(LOCK_FILE, 'wx'));
      break;
    } catch (err) {
      if (err.code === 'EEXIST') takeIfStale();
      if (Date.now() >= end) {
        throw new Error(`Another vike-data process holds ${LOCK_FILE} (${err.code}); try again. `
          + 'If this repeats with no other vike-data running, delete that file.');
      }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  try {
    return await fn();
  } finally {
    try { unlinkSync(LOCK_FILE); } catch { /* taken over as stale */ }
  }
}

// A lock older than LOCK_STALE_MS belongs to a process that died. It is renamed away before it is deleted, so of two
// processes taking it over only one succeeds; one that is fresh after the rename is a new lock taken in between, and
// goes back (link fails if yet another is there). The caller then competes for the lock with `wx` as usual.
function takeIfStale() {
  try {
    if (Date.now() - statSync(LOCK_FILE).mtimeMs <= LOCK_STALE_MS) return;
  } catch {
    return;      // released meanwhile
  }
  const grabbed = `${LOCK_FILE}.${process.pid}.${randomBytes(4).toString('hex')}`;
  try {
    renameSync(LOCK_FILE, grabbed);
  } catch {
    return;      // another process took it over first
  }
  try {
    if (Date.now() - statSync(grabbed).mtimeMs <= LOCK_STALE_MS) linkSync(grabbed, LOCK_FILE);
  } catch { /* a newer lock is in place */ }
  try { unlinkSync(grabbed); } catch { /* gone */ }
}

export function getEndpoint() {
  return process.env.VIKE_MCP_URL || 'https://data.vike.io/mcp';
}
