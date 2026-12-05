// `vike-data mcp add`: the file clients (Cursor, Gemini CLI) in a throwaway home, and the command lines of the shell
// clients (VS Code, Claude Code). No client is touched and no connection leaves the machine.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clientCommand, upsertCodexToml } from '../src/commands/mcp.js';

const CLI = resolve(fileURLToPath(import.meta.url), '..', '..', 'src', 'index.js');
const KEY = 'vk_test_0123456789abcdef';

function run(args, home, env = {}) {
  return spawnSync(process.execPath, [CLI, 'mcp', 'add', ...args], {
    env: {
      ...process.env, HOME: home, USERPROFILE: home, VIKE_API_KEY: KEY,
      VIKE_NO_TELEMETRY: '1', VIKE_NO_UPDATE_CHECK: '1', VIKE_NO_ANON: '1', ...env,
    },
    encoding: 'utf8',
  });
}

describe('vike-data mcp add', () => {
  let home;
  beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'vike-mcp-')); });
  afterEach(() => { rmSync(home, { recursive: true, force: true }); });

  it('needs a client', () => {
    const r = run([], home);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/No client selected/);
  });

  it('--cursor and --gemini write the server with the key, keep other servers, and never print the key', () => {
    mkdirSync(join(home, '.gemini'));
    writeFileSync(join(home, '.gemini', 'settings.json'), JSON.stringify({ theme: 'dark', mcpServers: { other: { command: 'x' } } }));
    const r = run(['--cursor', '--gemini'], home);
    expect(r.status ?? 0).toBe(0);
    const cursor = JSON.parse(readFileSync(join(home, '.cursor', 'mcp.json'), 'utf8'));
    expect(cursor.mcpServers.vike).toEqual({ url: 'https://data.vike.io/mcp', headers: { 'X-API-KEY': KEY } });
    const gemini = JSON.parse(readFileSync(join(home, '.gemini', 'settings.json'), 'utf8'));
    expect(gemini.theme).toBe('dark');
    expect(gemini.mcpServers.other).toEqual({ command: 'x' });
    expect(gemini.mcpServers.vike).toEqual({ httpUrl: 'https://data.vike.io/mcp', headers: { 'X-API-KEY': KEY } });
    expect(r.stdout + r.stderr).not.toContain(KEY);
    if (process.platform !== 'win32') expect(statSync(join(home, '.cursor', 'mcp.json')).mode & 0o077).toBe(0);
    expect(run(['--cursor'], home).stdout).toMatch(/updated/);
  });

  it('leaves a file that is not plain JSON alone', () => {
    mkdirSync(join(home, '.cursor'));
    const p = join(home, '.cursor', 'mcp.json');
    writeFileSync(p, '{ // a comment\n}');
    const r = run(['--cursor'], home);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/not plain JSON/);
    expect(readFileSync(p, 'utf8')).toBe('{ // a comment\n}');
  });

  it('refuses a key with characters no key has', () => {
    const r = run(['--cursor'], home, { VIKE_API_KEY: 'vk_x" & calc' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/characters no vike key has/);
  });

  it('--codex writes [mcp_servers.vike] into config.toml and keeps every other table', () => {
    mkdirSync(join(home, '.codex'));
    const p = join(home, '.codex', 'config.toml');
    writeFileSync(p, 'model = "o4"\n\n[mcp_servers.vike]\nurl = "https://old"\n\n[mcp_servers.vike.env]\nA = "1"\n\n[mcp_servers.figma]\nurl = "https://mcp.figma.com/mcp"\n');
    const r = run(['--codex'], home);
    expect(r.status ?? 0).toBe(0);
    expect(r.stdout).toMatch(/updated/);
    expect(readFileSync(p, 'utf8')).toBe('model = "o4"\n\n[mcp_servers.figma]\nurl = "https://mcp.figma.com/mcp"\n\n'
      + `[mcp_servers.vike]\nurl = "https://data.vike.io/mcp"\nhttp_headers = { "X-API-KEY" = "${KEY}" }\n`);
  });

  it('upsertCodexToml: a new file, no header after a browser login, an inline vike left alone', () => {
    expect(upsertCodexToml('', 'https://data.vike.io/mcp')).toBe('[mcp_servers.vike]\nurl = "https://data.vike.io/mcp"\n');
    expect(upsertCodexToml('[mcp_servers]\nvike = { url = "x" }\n', 'https://data.vike.io/mcp')).toBeNull();
  });

  it('the VS Code and Claude Code command lines', () => {
    const headers = { 'X-API-KEY': KEY };
    expect(clientCommand('vscode', 'https://data.vike.io/mcp', headers)).toEqual(['code', ['--add-mcp',
      JSON.stringify({ name: 'vike', type: 'http', url: 'https://data.vike.io/mcp', headers })]]);
    expect(clientCommand('claude', 'https://data.vike.io/mcp')).toEqual(['claude', ['mcp', 'add-json', 'vike',
      '{"type":"http","url":"https://data.vike.io/mcp"}', '--scope', 'user']]);
  });
});
