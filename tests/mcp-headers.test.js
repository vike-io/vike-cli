// The Claude Code plugin's headersHelper (.claude-plugin/plugin.json -> scripts/mcp-headers.cmd): which header it
// prints for which ~/.vike/config.json, and that it never writes an existing config. Three ways in:
// - sh (Linux CI): the plugin.json command through /bin/sh, as Claude Code runs it on macOS and Linux, with a fake
//   curl on PATH;
// - pwsh (Linux CI, where installed): mcp-headers.ps1 with Invoke-RestMethod replaced;
// - cmd.exe (the windows-latest CI job): the plugin.json command through `cmd /d /s /c`, as Claude Code runs it on
//   Windows, from a plugin directory with a space in its path; config-present cases only, so nothing is fetched.
// HOME / USERPROFILE is a temp dir; nothing leaves the machine.

import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HELPER = JSON.parse(readFileSync(join(ROOT, '.claude-plugin/plugin.json'), 'utf8')).mcpServers.vike.headersHelper;
const WIN = process.platform === 'win32';
const ANON = 'vk_anon_AbC-9_xyz';
const HAS_PWSH = !WIN && spawnSync('pwsh', ['-NoProfile', '-Command', 'exit 0']).status === 0;
const json = (o) => JSON.stringify(o, null, 2);
const SIGNED_IN = { client_id: 'c', client_secret: 'vk_cs', access_token: 'vk_oat', refresh_token: 'vk_ort' };

// [what the config holds, the file (an object is written as the CLI writes it), the headers]
const PRESENT = [
  ['a saved key', { api_key: 'vk_Key-1_2', saved_at: '2026-12-01T00:00:00.000Z' }, { 'X-API-KEY': 'vk_Key-1_2' }],
  ['a key beside a browser sign-in', { api_key: 'vk_Key-1_2', oauth: SIGNED_IN }, { 'X-API-KEY': 'vk_Key-1_2' }],
  ['the browser sign-in', { oauth: SIGNED_IN }, {}],
  ['a browser sign-in beside an anonymous token', { oauth: SIGNED_IN, anon_token: ANON }, {}],
  ['an anonymous token after a sign-out', { oauth: { client_id: 'c', client_secret: 'vk_cs' }, anon_token: ANON },
    { 'X-API-KEY': ANON }],
  ['no credential', {}, {}],
  ['a value that would break the JSON', { api_key: 'vk_a b' }, {}],
  ['a file that is not JSON', '{"api_key": "vk_', {}],
];
const text = (cfg) => (typeof cfg === 'string' ? cfg : json(cfg));

const FAKE_CURL = `#!/bin/sh
printf '%s\\n' "$@" > "$NET_LOG"
if [ -n "$RACE_CONFIG" ]; then mkdir -p "$HOME/.vike"; printf '%s' "$RACE_CONFIG" > "$HOME/.vike/config.json"; fi
[ -n "$FAKE_ANON" ] || exit 22
printf '{"token":"%s","daily_limit":50,"resets":"00:00 UTC"}' "$FAKE_ANON"
`;
const FAKE_IRM = `function Invoke-RestMethod($Method, $Uri, [switch]$UseBasicParsing, $TimeoutSec, $UserAgent, $ContentType, $Body) {
  "$Method $Uri $TimeoutSec $Body" | Set-Content $env:NET_LOG
  if ($env:RACE_CONFIG) {
    $d = Join-Path $env:USERPROFILE '.vike'
    [void][IO.Directory]::CreateDirectory($d)
    [IO.File]::WriteAllText((Join-Path $d 'config.json'), $env:RACE_CONFIG)
  }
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

function run(half, h, fakeAnon = '', race = '') {
  const env = { ...process.env, HOME: h, USERPROFILE: h, PATH: `${bin}${delimiter}${process.env.PATH}`,
    NET_LOG: join(h, 'net.log'), FAKE_ANON: fakeAnon, RACE_CONFIG: race };
  const out = half === 'sh'
    ? execFileSync('/bin/sh', ['-c', HELPER.replace('${CLAUDE_PLUGIN_ROOT}', ROOT)], { env, encoding: 'utf8', cwd: ROOT })
    : execFileSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', `${FAKE_IRM}\n& '${join(ROOT, 'scripts/mcp-headers.ps1')}'`],
      { env, encoding: 'utf8' });
  return JSON.parse(out);
}

describe.each([['sh', !WIN], ['pwsh', HAS_PWSH]])('mcp-headers (%s)', (half, can) => {
  if (!can) {
    it.skip(`${half} is not available here`);
    return;
  }

  it.each(PRESENT)('%s: prints its header, fetches nothing, and the file stays as it was', (_, cfg, want) => {
    const h = home(text(cfg));
    expect(run(half, h, ANON)).toEqual(want);
    expect(readFileSync(join(h, '.vike/config.json'), 'utf8')).toBe(text(cfg));
    expect(existsSync(join(h, 'net.log'))).toBe(false);
  });

  it('no config: a new anonymous token, saved in a new file the CLI reads', () => {
    const h = home();
    expect(run(half, h, ANON)).toEqual({ 'X-API-KEY': ANON });
    expect(JSON.parse(readFileSync(join(h, '.vike/config.json'), 'utf8'))).toEqual({ anon_token: ANON });
    expect(readdirSync(join(h, '.vike'))).toEqual(['config.json']);
    const net = readFileSync(join(h, 'net.log'), 'utf8');
    expect(net).toContain('https://data.vike.io/v1/anon');
    expect(net).toContain('{"source":"claude-code-plugin"}');
    // well inside Claude Code's 10 s
    expect(net).toMatch(half === 'sh' ? /--connect-timeout\n3\n--max-time\n5\n/ : / 4 /);
    if (half === 'sh') {
      expect(statSync(join(h, '.vike')).mode & 0o777).toBe(0o700);
      expect(statSync(join(h, '.vike/config.json')).mode & 0o777).toBe(0o600);
    }
  });

  it('no config, and the CLI writes one while the token is on its way: that file stays, the new token is sent', () => {
    const h = home();
    const theirs = json({ api_key: 'vk_from_cli' });
    expect(run(half, h, ANON, theirs)).toEqual({ 'X-API-KEY': ANON });
    expect(readFileSync(join(h, '.vike/config.json'), 'utf8')).toBe(theirs);
    expect(readdirSync(join(h, '.vike'))).toEqual(['config.json']);      // no temp file left behind
  });

  it.each([['refused or offline', ''], ['not an anonymous token', 'vk_x"y']])('no config, %s: {} and no file', (_, fake) => {
    const h = home();
    expect(run(half, h, fake)).toEqual({});
    expect(existsSync(join(h, '.vike'))).toBe(false);
  });
});

describe.runIf(WIN)('mcp-headers (cmd.exe, plugin path with a space)', () => {
  let line;
  beforeAll(() => {
    const plugin = join(tmp, 'plugin root');
    mkdirSync(join(plugin, 'scripts'), { recursive: true });
    for (const f of ['mcp-headers.cmd', 'mcp-headers.ps1']) copyFileSync(join(ROOT, 'scripts', f), join(plugin, 'scripts', f));
    // Claude Code substitutes the plugin path with forward slashes on Windows, and runs the helper through cmd.exe.
    line = HELPER.replace('${CLAUDE_PLUGIN_ROOT}', plugin.replaceAll('\\', '/'));
  });

  it.each(PRESENT)('%s: prints its header, and the file stays as it was', (_, cfg, want) => {
    const h = home(text(cfg));
    const r = spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], {
      env: { ...process.env, USERPROFILE: h, HOME: h }, encoding: 'utf8', windowsVerbatimArguments: true, timeout: 25_000,
    });
    expect(JSON.parse(r.stdout)).toEqual(want);
    expect(readFileSync(join(h, '.vike/config.json'), 'utf8')).toBe(text(cfg));
  });
});
