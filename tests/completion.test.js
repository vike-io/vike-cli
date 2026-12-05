// `vike-data completion`: the scripts come from the real command tree, and each one completes in its own shell where
// that shell is on this machine (bash on Linux and macOS CI, pwsh where installed).

import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = resolve(fileURLToPath(import.meta.url), '..', '..', 'src', 'index.js');
const script = (shell) => spawnSync(process.execPath, [CLI, 'completion', shell], {
  env: { ...process.env, VIKE_NO_TELEMETRY: '1', VIKE_NO_UPDATE_CHECK: '1' }, encoding: 'utf8',
});
const has = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' }).status === 0;

describe('vike-data completion', () => {
  it('prints all three scripts from the command tree, refuses another shell', () => {
    for (const shell of ['bash', 'zsh', 'powershell']) {
      const r = script(shell);
      expect(r.status ?? 0).toBe(0);
      expect(r.stdout).toContain('oi-flow');
      expect(r.stdout).toContain('--codex');
    }
    expect(script('fish').status).toBe(1);
  });

  // Windows' `bash` can be WSL's, whose paths differ: only where bash is the system shell.
  it.runIf(process.platform !== 'win32' && has('bash', ['-c', '[[ ${BASH_VERSINFO[0]} -ge 4 ]]']))('bash completes commands, subcommands and flags', () => {
    const complete = (words) => spawnSync('bash', ['-c', `${script('bash').stdout}
COMP_WORDS=(${words}); COMP_CWORD=$(( \${#COMP_WORDS[@]} - 1 )); _vike_data; echo "\${COMPREPLY[*]}"`], { encoding: 'utf8' }).stdout.trim();
    expect(complete("vike-data hl oi")).toBe('oi-flow oi-movers');
    expect(complete("vike-data mcp add --co")).toBe('--codex');
    expect(complete("vike-data stream hl --channel hl.book --filter coin=BTC --curs")).toBe('--cursor');
  });

  it.runIf(has('pwsh', ['-NoProfile', '-Command', 'exit 0']))('PowerShell completes commands and flags', () => {
    const complete = (line) => spawnSync('pwsh', ['-NoProfile', '-Command', `${script('powershell').stdout}
(TabExpansion2 '${line}' ${line.length}).CompletionMatches.CompletionText -join ' '`], { encoding: 'utf8' }).stdout.trim();
    expect(complete('vike-data hl oi')).toBe('oi-flow oi-movers');
    expect(complete('vike-data mcp add --co')).toBe('--codex');
  }, 30_000);
});
