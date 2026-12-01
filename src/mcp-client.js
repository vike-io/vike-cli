import { URL } from 'node:url';
import { requireCredential, authHeaders, getEndpoint } from './auth.js';
import { readPackageVersion } from './util.js';

// The installed package's own version: npm_package_version is set only under `npm run`.
export const USER_AGENT = `vike-cli/${readPackageVersion()}`;

let _id = 0;
function nextId() { return ++_id; }

// A fetch error can quote a header value (an invalid one, e.g. a key pasted with a newline): never echo the key.
export function redact(message, apiKey) {
  return apiKey ? String(message).split(apiKey).join('vk_***') : String(message);
}

// fetch, with any error message cleared of the key.
async function post(endpoint, apiKey, init) {
  try {
    return await fetch(endpoint, init);
  } catch (err) {
    throw Object.assign(new Error(redact(err.message, apiKey)), { name: err.name });
  }
}

// post() with a deadline on the response headers; a failure says which, timeout or network.
async function send(endpoint, apiKey, init, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await post(endpoint, apiKey, { ...init, signal: ctrl.signal });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw new Error(`Network error: ${err.message}`);
  } finally {
    clearTimeout(t);
  }
}

// One authenticated request: a key in X-API-KEY (opts.apiKey, or the saved credential), a browser login's token as a
// bearer. A bearer refused with 401 is refreshed and the request sent once more.
async function authed(url, init, opts) {
  let cred = opts.apiKey ? { type: 'api_key', value: opts.apiKey } : await requireCredential();
  for (let retried = false; ; retried = true) {
    const resp = await send(url, cred.value, {
      ...init, headers: { ...init.headers, ...authHeaders(cred), 'User-Agent': USER_AGENT },
    }, opts.timeoutMs ?? 60_000);
    if (resp.status !== 401 || cred.type !== 'oauth' || retried) return resp;
    cred = await requireCredential({ stale: cred.value });
  }
}

export async function callTool(toolName, args = {}, opts = {}) {
  // argsText: the caller's own JSON object text, sent byte for byte (a 77-digit number is not rounded).
  const envelope = JSON.stringify({ jsonrpc: '2.0', id: nextId(), method: 'tools/call' });
  const body = `${envelope.slice(0, -1)},"params":{"name":${JSON.stringify(toolName)},`
    + `"arguments":${opts.argsText ?? JSON.stringify(args)}}}`;

  const resp = await authed(opts.endpoint ?? getEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  }, opts);

  const text = await resp.text();
  let json;
  try { json = JSON.parse(text); } catch {
    throw new Error(`Bad response (HTTP ${resp.status}): ${text.slice(0, 200)}`);
  }

  if (json.error) {
    const msg = json.error.message ?? 'Unknown MCP error';
    throw new Error(`MCP error ${json.error.code}: ${msg}`);
  }

  // tools/call returns { content: [{type:'text', text: JSON}], isError }
  const content = json.result?.content?.[0]?.text;
  let parsed = content;
  try { parsed = JSON.parse(content); } catch { /* plain text */ }
  if (json.result?.isError) {
    // An in-band failure ({"error": ...}) is an error in every output mode, so the exit code is 1.
    throw new Error(String(parsed?.error ?? parsed?.[0]?.error ?? content ?? 'tool error'));
  }
  if (!content) return json.result;
  // raw: the tool's text as sent, so integers above 2^53 survive.
  return opts.raw ? content : parsed;
}

// GET one REST route (`/v1/...`) on the MCP endpoint's origin with the same credential; an unset param is not sent.
export async function getRest(path, params = {}, opts = {}) {
  const url = new URL(path, opts.endpoint ?? getEndpoint());
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) url.searchParams.set(k, v);
  }
  const resp = await authed(url.href, { headers: {} }, opts);

  const text = await resp.text();
  let json;
  try { json = JSON.parse(text); } catch {
    throw new Error(`Bad response (HTTP ${resp.status}): ${text.slice(0, 200)}`);
  }
  if (!resp.ok) {
    // 429 {"error": {"message"}}, 422 {"error": "<readable>"}, any other refusal {"detail": ...}
    const e = json?.error?.message ?? json?.error ?? json?.detail ?? text.slice(0, 200);
    throw new Error(`HTTP ${resp.status}: ${typeof e === 'string' ? e : JSON.stringify(e)}`);
  }
  return json;
}

export async function listTools(opts = {}) {
  const body = {
    jsonrpc: '2.0',
    id: nextId(),
    method: 'tools/list',
    params: {},
  };
  const resp = await authed(opts.endpoint ?? getEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }, opts);
  const json = await resp.json();
  if (json.error) throw new Error(json.error.message);
  return json.result?.tools ?? [];
}

export async function ping(opts = {}) {
  // No credential fails early: doctor and init use ping to check the credential, not only the endpoint.
  const resp = await authed(opts.endpoint ?? getEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: nextId(), method: 'initialize', params: {},
    }),
  }, opts);
  return { status: resp.status, body: await resp.json() };
}
