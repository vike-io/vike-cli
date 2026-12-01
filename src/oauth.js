// Browser sign-in: OAuth 2.1 authorization code + PKCE (S256) against vike.io, with a loopback redirect. The
// browser hands the code to a listener on 127.0.0.1 on THIS machine; the server has no device-code flow.
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { URL, URLSearchParams } from 'node:url';
import { readPackageVersion } from './util.js';

export const ISSUER = 'https://vike.io';
const USER_AGENT = `vike-cli/${readPackageVersion()}`;
const CLIENT_NAME = 'vike-data CLI';
const SCOPE = 'mcp:tools';
const LOGIN_TIMEOUT_MS = 5 * 60_000;
const REQUEST_TIMEOUT_MS = 15_000;

const b64url = (buf) => buf.toString('base64url');

export function pkce() {
  const verifier = b64url(randomBytes(32));      // 43 characters (RFC 7636: 43-128)
  return { verifier, challenge: b64url(createHash('sha256').update(verifier).digest()) };
}

// POST to vike.io: a form, or JSON for the registration. A refusal throws with the OAuth error code in `oauthError`
// (no code: vike.io down or unreachable). Neither message carries a token or secret.
export async function oauthPost(path, params, { json = false } = {}) {
  let resp;
  try {
    resp = await fetch(ISSUER + path, {
      method: 'POST',
      headers: { 'User-Agent': USER_AGENT, ...(json ? { 'Content-Type': 'application/json' } : {}) },
      body: json ? JSON.stringify(params) : new URLSearchParams(params),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    throw new Error(`Could not reach ${ISSUER}: ${err.message}`);
  }
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const why = body.error ?? `HTTP ${resp.status}`;
    throw Object.assign(
      new Error(`${ISSUER}${path} refused: ${why}${body.error_description ? ` (${body.error_description})` : ''}`),
      { oauthError: body.error },
    );
  }
  return body;
}

// A token response -> what the config keeps. expires_at is absolute, so any process can tell it is due.
export function tokenFields(t, refreshToken) {
  if (!t.access_token) throw new Error(`${ISSUER} sent no access token`);
  return {
    access_token: t.access_token,
    refresh_token: t.refresh_token ?? refreshToken,
    expires_at: new Date(Date.now() + (Number(t.expires_in) || 3600) * 1000).toISOString(),
  };
}

// Both tokens, each tried whatever happens to the other; true only if every revocation was accepted.
export async function revoke(o) {
  const results = await Promise.allSettled([[o.refresh_token, 'refresh_token'], [o.access_token, 'access_token']]
    .filter(([token]) => token)
    .map(([token, hint]) => oauthPost('/oauth/revoke', {
      token, token_type_hint: hint, client_id: o.client_id, client_secret: o.client_secret,
    })));
  return results.every((r) => r.status === 'fulfilled');
}

export function openBrowser(url) {
  // Windows: the quotes keep cmd from reading the URL's & as a command separator.
  const [cmd, args, extra] = process.platform === 'win32'
    ? ['cmd', ['/c', 'start', '""', `"${url}"`], { windowsVerbatimArguments: true }]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url], {}];
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', windowsHide: true, ...extra });
    child.on('error', () => {});      // no opener on this machine: the URL is printed already
    child.unref();
  } catch { /* the URL is printed already */ }
}

function listen(port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject).listen(port, '127.0.0.1', () => resolve(server));
  });
}

function page(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' }).end(
    '<!doctype html><meta charset="utf-8"><title>vike-data</title>'
    + '<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem">'
    + `<h1>vike-data</h1><p>${text}</p>`,
  );
}

// Resolves to the code of the redirect that carries our state. A request with another state (a stale tab, or not
// from vike.io) gets an error page and the wait goes on.
function waitForCode(server, state, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(
      `No sign-in within ${Math.round(timeoutMs / 60_000)} minutes. Run \`vike-data login\` again.`,
    )), timeoutMs);
    server.on('request', (req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname !== '/callback') return page(res, 404, 'Not found.');
      const q = url.searchParams;
      if (q.get('state') !== state) {
        return page(res, 400, 'This page is not from the sign-in the terminal is waiting for. '
          + 'Run <code>vike-data login</code> again.');
      }
      clearTimeout(timer);
      if (q.get('code')) {
        page(res, 200, 'Signed in. You can close this tab and go back to the terminal.');
        resolve(q.get('code'));
      } else {
        const error = String(q.get('error') ?? 'no code').replace(/[^\w.-]/g, '');
        page(res, 400, `Sign-in did not finish (${error}). Run <code>vike-data login</code> again.`);
        reject(new Error(`Sign-in did not finish: ${error}`));
      }
    });
  });
}

// A saved client the server no longer knows would strand the user on an error page in the browser. A refresh grant
// with no token checks the client and nothing else: invalid_client, or invalid_request for a known one.
async function clientKnown(c) {
  try {
    await oauthPost('/oauth/token', { grant_type: 'refresh_token', client_id: c.client_id, client_secret: c.client_secret });
  } catch (err) {
    return err.oauthError !== 'invalid_client';
  }
  return true;
}

function savedPort(saved) {
  try {
    return saved?.client_id && saved.client_secret ? Number(new URL(saved.redirect_uri).port) : 0;
  } catch {
    return 0;
  }
}

// The whole sign-in; resolves to the config's `oauth` object. The saved client is re-used on its own port (its
// redirect_uri must match exactly); a busy port, or no saved client, registers a new one on a free port. `port`
// (--port) asks for one port: the saved client if it is its port, else a new client there.
export async function browserLogin({
  saved, port, browser = true, open = openBrowser, log = () => {}, timeoutMs = LOGIN_TIMEOUT_MS,
} = {}) {
  let client = null;
  let server;
  const savedAt = savedPort(saved);
  const want = port || savedAt;
  if (want) {
    try {
      server = await listen(want);
      if (want === savedAt) client = saved;
    } catch (err) {
      if (port) throw new Error(`Cannot listen on 127.0.0.1:${port} (${err.code}): choose another --port`);
      // the saved port is taken: a new client on another port
    }
  }
  if (!server) server = await listen(0);
  try {
    if (client && !(await clientKnown(client))) client = null;
    if (!client) {
      const redirectUri = `http://127.0.0.1:${server.address().port}/callback`;
      const r = await oauthPost('/oauth/register',
        { client_name: CLIENT_NAME, redirect_uris: [redirectUri], scope: SCOPE }, { json: true });
      client = { client_id: r.client_id, client_secret: r.client_secret, redirect_uri: redirectUri };
    }
    const { verifier, challenge } = pkce();
    const state = b64url(randomBytes(16));
    const url = `${ISSUER}/oauth/authorize?${new URLSearchParams({
      response_type: 'code', client_id: client.client_id, redirect_uri: client.redirect_uri,
      code_challenge: challenge, code_challenge_method: 'S256', scope: SCOPE, state,
    })}`;
    const answer = waitForCode(server, state, timeoutMs);
    const back = new URL(client.redirect_uri);
    log(browser
      ? 'Opening your browser to sign in to vike.io. If it does not open, visit this URL:'
      : 'Open this URL in a browser to sign in to vike.io:');
    log(`\n  ${url}\n`);
    if (!browser) {
      log(`From another computer, forward the port first: ssh -L ${back.port}:127.0.0.1:${back.port} <this host>`);
    }
    log(`Waiting for the browser at ${back.origin} (${Math.round(timeoutMs / 60_000)} minutes; Ctrl+C cancels)...`);
    if (browser) open(url);
    const code = await answer;
    const t = await oauthPost('/oauth/token', {
      grant_type: 'authorization_code', code, redirect_uri: client.redirect_uri, code_verifier: verifier,
      client_id: client.client_id, client_secret: client.client_secret,
    });
    return {
      client_id: client.client_id, client_secret: client.client_secret, redirect_uri: client.redirect_uri,
      ...tokenFields(t),
    };
  } finally {
    server.close();     // idle connections close now; a page being sent ends with Connection: close
  }
}
