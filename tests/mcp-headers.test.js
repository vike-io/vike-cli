// The Claude Code plugin's headersHelper (.claude-plugin/plugin.json -> scripts/mcp-headers.cmd): which header it
// prints for which ~/.vike/config.json, and that it never writes an existing config. Both halves run: the sh one as
// Claude Code runs it on macOS and Linux (the plugin.json command through sh, with a fake curl on PATH), and the
// Windows one (mcp-headers.ps1) under pwsh when present, with Invoke-RestMethod replaced. HOME is a temp dir; nothing
// leaves the machine.

import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HELPER = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/plugin.json'), 'utf8')).mcpServers.vike.headersHelper;
const PS1 = join(ROOT, 'scripts/mcp-headers.ps1');
const ANON = 'vk_anon_AbC-9_xyz';
const HAS_PWSH = spawnSync('pwsh', ['-NoProfile', '-Command', 'exit 0']).status === 0;

const FAKE_CURL = `#!/bin/sh
printf '%s\\n' "$@" > "$NET_LOG"
[ -n "$FAKE_ANON" ] || exit 22
printf '{"token":"%s","daily_limit":50,"resets":"00:00 UTC"}' "$FAKE_ANON"
`;
const FAKE_IRM = `function Invoke-RestMethod($Method, $Uri, [switch]$UseBasicParsing, $TimeoutSec, $UserAgent, $ContentType, $Body) {
  "$Method $Uri $TimeoutSec $Body" | Set-Content $env:NET_LOG
  if (-not $env:FAKE_ANON) { throw 'offline' }
  [pscustomobject]@{ token = $env:FAKE_ANON; daily_limit = 50 }
}`;

let tmp, bin;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'vike-mcp-headers-'));
  bin = join(tmp, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'curl'), FAKE_CURL);
  chmodSync(join(bin, 'curl'), 0o755);
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

let n = 0;
function home(config) {
  const h = join(tmp, `home${n++}`);
  mkdirSync(h);
  if (config === undefined) return h;        // no ~/.vike either
  mkdirSync(join(h, '.vike'));
  writeFileSync(join(h, '.vike/config.json'), config);
  return h;
}

function run(half, h, fakeAnon = '') {
  const env = { ...process.env, HOME: h, PATH: `${bin}${delimiter}${process.env.PATH}`, NET_LOG: join(h, 'net.log'),
    FAKE_ANON: fakeAnon };
  delete env.USERPROFILE;
  const out = half === 'sh'
    ? execFileSync('/bin/sh', ['-c', HELPER.replace('${CLAUDE_PLUGIN_ROOT}', ROOT)], { env, encoding: 'utf8', cwd: ROOT })
    : execFileSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', `${FAKE_IRM}\n& '${PS1}'`], { env, encoding: 'utf8' });
  return JSON.parse(out);
}

// sh on every CI run (ubuntu); pwsh where it is installed (GitHub's ubuntu runners have it).
describe.each([['sh', process.platform !== 'win32'], ['pwsh', HAS_PWSH]])('mcp-headers (%s)', (half, can) => {
  if (!can) {
    it.skip(`${half} is not available here`);
    return;
  }
  const json = (o) => JSON.stringify(o, null, 2);

  it.each([
    ['a saved key', { api_key: 'vk_Key-1_2', saved_at: '2026-12-01T00:00:00.000Z' }, { 'X-API-KEY': 'vk_Key-1_2' }],
    ['an anonymous token', { oauth: { client_id: 'c' }, anon_token: ANON }, { 'X-API-KEY': ANON }],
    ['the browser sign-in', { oauth: { client_id: 'c', access_token: 'vk_oat', refresh_token: 'vk_ort' } }, {}],
    ['no credential', {}, {}],
    ['a value that would break the JSON', { api_key: 'vk_a b' }, {}],
  ])('%s: prints its header, and the file stays as it was', (_, cfg, want) => {
    const h = home(json(cfg));
    expect(run(half, h, ANON)).toEqual(want);
    expect(readFileSync(join(h, '.vike/config.json'), 'utf8')).toBe(json(cfg));
    expect(existsSync(join(h, 'net.log'))).toBe(false);
  });

  it('a config that is not JSON: {}', () => {
    expect(run(half, home('{"api_key": "vk_'), ANON)).toEqual({});
  });

  it('no config: a new anonymous token, saved in a new file the CLI reads', () => {
    const h = home();
    expect(run(half, h, ANON)).toEqual({ 'X-API-KEY': ANON });
    expect(JSON.parse(readFileSync(join(h, '.vike/config.json'), 'utf8'))).toEqual({ anon_token: ANON });
    const net = readFileSync(join(h, 'net.log'), 'utf8');
    expect(net).toContain('https://data.vike.io/v1/anon');
    expect(net).toContain('{"source":"claude-code-plugin"}');
    expect(net).toMatch(/\b8\b/);      // the time limit, well inside Claude Code's 10 s
    if (half === 'sh') {
      expect(statSync(join(h, '.vike')).mode & 0o777).toBe(0o700);
      expect(statSync(join(h, '.vike/config.json')).mode & 0o777).toBe(0o600);
    }
  });

  it.each([['refused or offline', ''], ['not an anonymous token', 'vk_x"y']])('no config, %s: {} and no file', (_, fake) => {
    const h = home();
    expect(run(half, h, fake)).toEqual({});
    expect(existsSync(join(h, '.vike/config.json'))).toBe(false);
  });
});
