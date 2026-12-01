// The free anonymous token: created when there is no credential, its notices and limits, and the login that replaces
// it. fetch is mocked and ~/.vike is a temp dir: nothing leaves the machine.

import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Command } from 'commander';
import { ANON_EXIT_CODE, describeCredential, readConfig } from '../src/auth.js';
import { callTool, getRest, resetNotice } from '../src/mcp-client.js';
import { registerLogin, registerLogout, registerWhoami } from '../src/commands/auth.js';
import { registerCall } from '../src/commands/call.js';
import { registerDoctor } from '../src/commands/doctor.js';

vi.mock('node:os', async (importOriginal) => {
  const os = await importOriginal();
  const { mkdtempSync } = await import('node:fs');
  const { join: joinPath } = await import('node:path');
  const home = mkdtempSync(joinPath(os.tmpdir(), 'vike-anon-test-'));
  return { ...os, homedir: () => home, default: { ...os, homedir: () => home } };
});

// The browser part of `login` is tested in auth.test.js; here it just succeeds.
vi.mock('../src/oauth.js', async (importOriginal) => ({
  ...(await importOriginal()),
  browserLogin: async () => ({
    client_id: 'vk_cid', client_secret: 'vk_csk', redirect_uri: 'http://127.0.0.1:1/callback',
    access_token: 'vk_oat_new', refresh_token: 'vk_ort_new', expires_at: new Date(Date.now() + 3600_000).toISOString(),
  }),
}));

const DIR = join(homedir(), '.vike');
const CONFIG = join(DIR, 'config.json');
const MCP = 'https://mcp.invalid/mcp';
const ANON = 'https://mcp.invalid/v1/anon';
const CLAIM = 'https://mcp.invalid/v1/anon/claim';
const TOKEN = 'vk_anon_0123456789abcdef';
const SIGNUP = 'https://vike.io/account?tab=api-keys';
const FIRST_LINE = 'Using a free anonymous token (50 requests a day). Run `vike-data login` for 400 a day.\n';
const LIMIT_TEXT = 'You have used the 50 free requests for today.\nThey reset at 00:00 UTC.\nRun `vike-data login` for 400 a day.';
const today = () => new Date().toISOString().slice(0, 10);

const reply = (status, body, headers = {}) => ({
  status, ok: status < 400, headers: new Headers(headers), json: async () => body, text: async () => JSON.stringify(body),
});
const created = () => reply(200, {
  token: TOKEN, daily_limit: 50, resets: '00:00 UTC', signup_url: SIGNUP, login_command: 'vike-data login',
});
const tool = (content, headers) => reply(200, { jsonrpc: '2.0', id: 1, result: { content } }, headers);
const text = (t) => ({ type: 'text', text: t });

function mockFetch(handler) {
  const fn = vi.fn(async (url, init = {}) => handler(String(url), init));
  vi.stubGlobal('fetch', fn);
  return fn;
}

function capture(stream) {
  const spy = vi.spyOn(stream, 'write').mockImplementation(() => true);
  return () => spy.mock.calls.map(([chunk]) => String(chunk));
}

function anonConfig(extra = {}) {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(CONFIG, JSON.stringify({ anon_token: TOKEN, ...extra }));
}

async function run(register, args) {
  const program = new Command();
  register(program);
  await program.parseAsync(['node', 'vike-data', ...args]);
}

beforeEach(() => {
  rmSync(DIR, { recursive: true, force: true });
  resetNotice();
  vi.stubEnv('VIKE_API_KEY', '');
  vi.stubEnv('VIKE_NO_ANON', '');
  vi.stubEnv('VIKE_ANON_SOURCE', '');
  vi.stubEnv('VIKE_MCP_URL', MCP);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

describe('creating the anonymous token', () => {
  it('no credential: one token is created, saved 0600, announced once on stderr, sent as X-API-KEY', async () => {
    const stderr = capture(process.stderr);
    const fetchMock = mockFetch((url) => (url === ANON ? created() : tool([text('{"ok":1}')])));
    expect(await callTool('wallet_ens', {})).toEqual({ ok: 1 });
    expect(await callTool('wallet_ens', {})).toEqual({ ok: 1 });

    expect(fetchMock.mock.calls.map(([u]) => u)).toEqual([ANON, MCP, MCP]);
    const create = fetchMock.mock.calls[0][1];
    expect(create.method).toBe('POST');
    expect(JSON.parse(create.body)).toEqual({ source: 'cli' });
    expect(create.headers['X-API-KEY']).toBeUndefined();
    expect(fetchMock.mock.calls[1][1].headers['X-API-KEY']).toBe(TOKEN);
    expect(readConfig().anon_token).toBe(TOKEN);
    if (process.platform !== 'win32') expect(statSync(CONFIG).mode & 0o777).toBe(0o600);
    expect(stderr()).toEqual([FIRST_LINE]);
  });

  it.each([
    ['skill-pack-7', 'skill-pack-7'],
    ['Bad Tag!', 'cli'],
    ['x'.repeat(41), 'cli'],
  ])('VIKE_ANON_SOURCE=%s is sent as source %s', async (tag, sent) => {
    vi.stubEnv('VIKE_ANON_SOURCE', tag);
    capture(process.stderr);
    const fetchMock = mockFetch((url) => (url === ANON ? created() : tool([text('{}')])));
    await callTool('wallet_ens', {});
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ source: sent });
  });

  it('commands started together share one new token (the lock)', async () => {
    capture(process.stderr);
    const fetchMock = mockFetch(async (url) => {
      if (url !== ANON) return tool([text('{}')]);
      await new Promise((r) => setTimeout(r, 50));
      return created();
    });
    await Promise.all([callTool('a', {}), callTool('b', {})]);
    expect(fetchMock.mock.calls.filter(([u]) => u === ANON)).toHaveLength(1);
  });

  it('VIKE_NO_ANON=1: no token is created, the "not signed in" error', async () => {
    vi.stubEnv('VIKE_NO_ANON', '1');
    const fetchMock = mockFetch(() => { throw new Error('no request expected'); });
    await expect(callTool('wallet_ens', {})).rejects.toThrow(/^Not signed in/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [429, 'anon_create_limit', 'No more free tokens from this address today.\nRun `vike-data login` for 400 a day.'],
    [403, 'anon_refused', 'Free anonymous tokens are not available from this network.'],
  ])('refused with %i: the server message, exit code 3, asked once, nothing saved', async (status, error, message) => {
    const fetchMock = mockFetch(() => reply(status, { error, message, signup_url: SIGNUP, login_command: 'vike-data login' }));
    const err = await callTool('wallet_ens', {}).catch((e) => e);
    expect(err).toMatchObject({ message, exitCode: ANON_EXIT_CODE });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readConfig().anon_token).toBeUndefined();
  });

  it('no /v1/anon on the server: the "not signed in" error, exit code 1', async () => {
    mockFetch(() => reply(404, { detail: 'Not Found' }));
    const err = await callTool('wallet_ens', {}).catch((e) => e);
    expect(err.message).toMatch(/^Not signed in.*\(no free anonymous token: HTTP 404\)$/);
    expect(err.exitCode).toBeUndefined();
  });
});

describe('a saved anonymous token the server no longer knows (401)', () => {
  const NEW = 'vk_anon_fedcba9876543210';
  const unknown = () => reply(401, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Invalid or missing API key' } });
  const sent = (fetchMock) => fetchMock.mock.calls.map(([u, i]) => (u === ANON ? 'create' : i.headers['X-API-KEY']));

  it('is dropped, a new one created once, and the request sent once more', async () => {
    anonConfig({ anon_remaining: { left: 30, day: today() } });
    const stderr = capture(process.stderr);
    const fetchMock = mockFetch((url, init) => {
      if (url === ANON) return reply(200, { token: NEW, daily_limit: 50 });
      return init.headers['X-API-KEY'] === NEW ? tool([text('{"ok":1}')]) : unknown();
    });
    expect(await callTool('wallet_ens', {})).toEqual({ ok: 1 });
    expect(sent(fetchMock)).toEqual([TOKEN, 'create', NEW]);
    expect(readConfig().anon_token).toBe(NEW);
    expect(readConfig().anon_remaining).toBeUndefined();
    expect(stderr()).toEqual([FIRST_LINE]);
  });

  it('the new one refused too: the 401 error, no second replacement', async () => {
    anonConfig();
    capture(process.stderr);
    const fetchMock = mockFetch((url) => (url === ANON ? reply(200, { token: NEW }) : unknown()));
    await expect(callTool('wallet_ens', {})).rejects.toThrow(/Invalid or missing API key/);
    expect(sent(fetchMock)).toEqual([TOKEN, 'create', NEW]);
  });

  it('no new token (creation limit): the server message, exit code 3, the refused token gone', async () => {
    anonConfig();
    const message = 'No more free tokens from this address today.';
    const fetchMock = mockFetch((url) => (url === ANON ? reply(429, { error: 'anon_create_limit', message }) : unknown()));
    await expect(callTool('wallet_ens', {})).rejects.toMatchObject({ message, exitCode: ANON_EXIT_CODE });
    expect(sent(fetchMock)).toEqual([TOKEN, 'create']);
    expect(readConfig().anon_token).toBeUndefined();
  });

  it('another process replaced it meanwhile: that token is used, none created', async () => {
    anonConfig();
    const fetchMock = mockFetch((url, init) => {
      if (init.headers['X-API-KEY'] === NEW) return tool([text('{"ok":1}')]);
      anonConfig({ anon_token: NEW });          // the other process won
      return unknown();
    });
    expect(await callTool('wallet_ens', {})).toEqual({ ok: 1 });
    expect(sent(fetchMock)).toEqual([TOKEN, NEW]);
  });

  it('a key refused with 401 is still not replaced', async () => {
    vi.stubEnv('VIKE_API_KEY', 'vk_bad_key');
    const fetchMock = mockFetch(() => unknown());
    await expect(callTool('wallet_ens', {})).rejects.toThrow(/Invalid or missing API key/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('notices and limits', () => {
  it('X-Vike-Notice: on stderr once per command, stdout stays the JSON result; the count is kept for whoami', async () => {
    anonConfig();
    const notice = 'Only 7 free requests left today. Run `vike-data login` for 400 a day.';
    mockFetch(() => tool([text('{"ok":1}')], { 'X-Vike-Anon-Remaining': '7', 'X-Vike-Notice': notice }));
    const stdout = capture(process.stdout);
    const stderr = capture(process.stderr);
    await run(registerCall, ['call', 'wallet_ens']);
    await callTool('wallet_ens', {});        // a second request of the same command
    expect(stdout()).toEqual(['{"ok":1}\n']);
    expect(stderr()).toEqual([`${notice}\n`]);
    expect(readConfig().anon_remaining).toEqual({ left: 7, day: today() });
  });

  it('the MCP warning item is not data: stripped and shown on stderr', async () => {
    anonConfig();
    const warning = 'Only 3 free requests left today.\nRun `vike-data login` for 400 a day.';
    mockFetch(() => tool([text('{"ok":1}'), text(warning)], { 'X-Vike-Anon-Remaining': '3' }));
    const stderr = capture(process.stderr);
    expect(await callTool('wallet_ens', {})).toEqual({ ok: 1 });
    expect(stderr()).toEqual([`${warning}\n`]);
  });

  it('the warning item and the header together: one line; an item first is found by its text', async () => {
    anonConfig();
    const notice = 'Only 2 free requests left today.';
    mockFetch(() => tool([text(notice), text('{"ok":1}')], { 'X-Vike-Anon-Remaining': '2', 'X-Vike-Notice': notice }));
    const stderr = capture(process.stderr);
    expect(await callTool('wallet_ens', {})).toEqual({ ok: 1 });
    expect(stderr()).toEqual([`${notice}\n`]);
  });

  it('more than 10 left: a second item is left alone', async () => {
    anonConfig();
    const fetchMock = mockFetch(() => tool([{ type: 'image', data: 'x' }, text('{"ok":1}')], { 'X-Vike-Anon-Remaining': '11' }));
    expect((await callTool('wallet_ens', {})).content).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an HTTP 429 body', (body) => reply(429, body)],
    ['a JSON-RPC error with the body in data (older servers)', (body) => reply(200, {
      jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'Anonymous daily limit', data: body },
    })],
    ['a tool result with isError and the body in structuredContent', (body) => reply(200, {
      jsonrpc: '2.0', id: 1, result: { isError: true, content: [text(body.message)], structuredContent: body },
    })],
  ])('the daily limit as %s: the message on stderr, exit code 3, not retried', async (_, shape) => {
    anonConfig();
    const fetchMock = mockFetch(() => shape({
      error: 'anon_daily_limit', message: LIMIT_TEXT, signup_url: SIGNUP, login_command: 'vike-data login',
    }));
    const stdout = capture(process.stdout);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await run(registerCall, ['call', 'wallet_ens', '--json']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(errors.mock.calls.map(([line]) => line)).toEqual([`vike: ${LIMIT_TEXT}`]);
    expect(JSON.parse(stdout()[0])).toEqual({ error: LIMIT_TEXT });     // stdout stays JSON
    expect(process.exitCode).toBe(ANON_EXIT_CODE);
  });

  it.each([
    ['a tool result with isError (HTTP 200)', 200, (body) => ({
      jsonrpc: '2.0', id: 1, result: { isError: true, content: [text(body.message)], structuredContent: body },
    })],
    ['HTTP 403 with a JSON-RPC error (older servers)', 403, (body) => ({
      jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'Forbidden', data: body },
    })],
  ])('MCP: a tool the anonymous token may not call, as %s: the server message, exit code 3, asked once', async (_, status, shape) => {
    anonConfig();
    const message = 'Sign in to use this tool.\nRun `vike-data login` (free, 400 a day).';
    const fetchMock = mockFetch(() => reply(status, shape({
      error: 'anon_scope', message, signup_url: SIGNUP, login_command: 'vike-data login',
    })));
    await expect(callTool('hl_trader_fills', {})).rejects.toMatchObject({ message, exitCode: ANON_EXIT_CODE });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('MCP: any other tool error (isError) keeps exit code 1, an anon_ field outside an error is data', async () => {
    anonConfig();
    mockFetch(() => reply(200, {
      jsonrpc: '2.0', id: 1, result: { isError: true, content: [text('{"error":"unknown symbol"}')], structuredContent: { error: 'unknown symbol' } },
    }));
    const err = await callTool('hl_market', {}).catch((e) => e);
    expect(err.message).toBe('unknown symbol');
    expect(err.exitCode).toBeUndefined();

    mockFetch(() => reply(200, {
      jsonrpc: '2.0', id: 1, result: { content: [text('{"ok":1}')], structuredContent: { error: 'anon_scope' } },
    }));
    expect(await callTool('hl_market', {})).toEqual({ ok: 1 });
  });

  it('REST: a refused scope (403 anon_scope) is the same refusal', async () => {
    anonConfig();
    mockFetch(() => reply(403, { error: 'anon_scope', message: 'Sign in to use this route.', signup_url: SIGNUP }));
    await expect(getRest('/v1/hyperliquid/traders')).rejects.toMatchObject({
      message: 'Sign in to use this route.', exitCode: ANON_EXIT_CODE,
    });
  });

  it('a key with another 429 keeps exit code 1', async () => {
    vi.stubEnv('VIKE_API_KEY', 'vk_key');
    mockFetch(() => reply(429, { error: { message: 'Hourly rate limit exceeded' } }));
    const err = await getRest('/v1/hyperliquid/traders').catch((e) => e);
    expect(err.message).toBe('HTTP 429: Hourly rate limit exceeded');
    expect(err.exitCode).toBeUndefined();
  });
});

describe('login, whoami, logout, doctor', () => {
  it.each([
    ['claimed', () => reply(200, { claimed: true }), true],
    ['claimed by another account (409)', () => reply(409, { error: 'anon_claimed_by_other' }), false],
    ['unreachable', () => { throw new TypeError('fetch failed'); }, false],
  ])('browser login with an anonymous token saved, %s: the login is kept, the token dropped', async (_, claim, claimed) => {
    anonConfig();
    const fetchMock = mockFetch(claim);
    const stdout = capture(process.stdout);
    capture(process.stderr);
    await run(registerLogin, ['login']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(CLAIM);
    expect(init.headers.Authorization).toBe('Bearer vk_oat_new');
    expect(JSON.parse(init.body)).toEqual({ anon_token: TOKEN });
    expect(JSON.parse(stdout()[0])).toMatchObject({ ok: true, auth: 'oauth', anon_claimed: claimed });
    expect(readConfig().oauth.access_token).toBe('vk_oat_new');
    expect(readConfig().anon_token).toBeUndefined();
  });

  it('login --api-key claims with the key in X-API-KEY and drops the token', async () => {
    anonConfig({ anon_remaining: { left: 4, day: today() } });
    const fetchMock = mockFetch(() => reply(200, { claimed: true }));
    const stdout = capture(process.stdout);
    await run(registerLogin, ['login', '--api-key', 'vk_live_key']);
    expect(fetchMock.mock.calls[0][0]).toBe(CLAIM);
    expect(fetchMock.mock.calls[0][1].headers['X-API-KEY']).toBe('vk_live_key');
    expect(JSON.parse(stdout()[0])).toMatchObject({ ok: true, anon_claimed: true });
    expect(readConfig()).toMatchObject({ api_key: 'vk_live_key' });
    expect(readConfig().anon_token).toBeUndefined();
    expect(readConfig().anon_remaining).toBeUndefined();
  });

  it('login with no anonymous token saved: no claim', async () => {
    const fetchMock = mockFetch(() => reply(200, {}));
    const stdout = capture(process.stdout);
    capture(process.stderr);
    await run(registerLogin, ['login']);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(JSON.parse(stdout()[0]).anon_claimed).toBeUndefined();
  });

  it('whoami: auth anonymous, the token masked, what is left today; logout removes it', async () => {
    anonConfig({ anon_remaining: { left: 7, day: today() } });
    const stdout = capture(process.stdout);
    await run(registerWhoami, ['whoami']);
    expect(stdout()[0]).not.toContain('0123456789');
    expect(JSON.parse(stdout()[0])).toEqual({
      authenticated: true, auth: 'anonymous', source: 'config', token: 'vk_anon_...cdef', remaining_today: 7,
    });

    const fetchMock = mockFetch(() => reply(200, {}));
    await run(registerLogout, ['logout']);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(JSON.parse(stdout()[1])).toEqual({ ok: true, cleared: true });
    expect(readConfig().anon_token).toBeUndefined();
    expect(describeCredential()).toBeNull();
  });

  it('whoami: a count from an earlier day is not shown', async () => {
    anonConfig({ anon_remaining: { left: 0, day: '2026-01-01' } });
    const stdout = capture(process.stdout);
    await run(registerWhoami, ['whoami']);
    expect(JSON.parse(stdout()[0]).remaining_today).toBeUndefined();
  });

  it('doctor with no credential: creates the token like any command and names it', async () => {
    const stderr = capture(process.stderr);
    const fetchMock = mockFetch((url, init) => {
      if (url === ANON) return created();
      return JSON.parse(init.body).method === 'tools/list'
        ? reply(200, { jsonrpc: '2.0', id: 1, result: { tools: [{ name: 'wallet_ens' }] } })
        : reply(200, { jsonrpc: '2.0', id: 1, result: { serverInfo: { name: 'vike', version: '1' } } });
    });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await run(registerDoctor, ['doctor']);
    expect(log.mock.calls.map(([line]) => line).join('\n'))
      .toMatch(/Credential\s+anonymous token vk_anon_\.\.\.cdef \(source: config\)/);
    expect(fetchMock.mock.calls.filter(([u]) => u === ANON)).toHaveLength(1);
    expect(stderr()).toEqual([FIRST_LINE]);
  });
});
