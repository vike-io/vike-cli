// `vike-data mcp add --cursor --vscode --claude-code --gemini`: register the Vike MCP server in an AI client with the
// CLI's own credential, so nobody copies JSON or a key by hand.
//   --cursor       ~/.cursor/mcp.json        mcpServers.vike = { url, headers }
//   --gemini       ~/.gemini/settings.json   mcpServers.vike = { httpUrl, headers }   (Gemini CLI: httpUrl = Streamable HTTP)
//   --vscode       `code --add-mcp <json>`   VS Code's own command, into the user profile
//   --claude-code  `claude mcp add-json vike <json> --scope user`
// The credential: a key (VIKE_API_KEY or saved) or the anonymous token goes in X-API-KEY; with none at all a free
// anonymous token is made, as for any command. A browser login's token lives an hour, so it is not written: the client
// then signs in to vike.io itself (OAuth) the first time it connects.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { describeCredential, requireCredential, getEndpoint, mask } from '../auth.js';

const NAME = 'vike';
const KEY_SHAPE = /^[A-Za-z0-9_-]+$/;      // every vike key and token; also keeps the Windows command line plain

async function credential() {
  const c = describeCredential() ?? await requireCredential();
  if (c.type === 'oauth') return { headers: undefined, label: 'no key: the client signs in to vike.io itself (browser login)' };
  if (!KEY_SHAPE.test(c.value)) throw new Error('the saved key has characters no vike key has: save it again with `vike-data init`');
  return { headers: { 'X-API-KEY': c.value }, label: `${c.type === 'anon' ? 'anonymous token' : 'API key'} ${mask(c.value)}` };
}

// Add or replace our entry, keep everything else. A file that is not a JSON object is left alone.
function upsertJson(path, entry) {
  let cfg = {};
  if (existsSync(path)) {
    try { cfg = JSON.parse(readFileSync(path, 'utf8')); } catch { cfg = null; }
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
      throw new Error(`${path} is not plain JSON: left as it was; add the server by hand`);
    }
  }
  const mode = cfg.mcpServers?.[NAME] ? 'updated' : 'added';
  cfg.mcpServers = { ...cfg.mcpServers, [NAME]: entry };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(cfg, null, 2)}\n`, { mode: 0o600 });      // the mode applies to a new file
  return `${mode} ${path}`;
}

// The client's own command for the shell targets: [program, args].
export function clientCommand(target, url, headers) {
  const entry = { type: 'http', url, ...(headers && { headers }) };
  if (target === 'vscode') return ['code', ['--add-mcp', JSON.stringify({ name: NAME, ...entry })]];
  return ['claude', ['mcp', 'add-json', NAME, JSON.stringify(entry), '--scope', 'user']];
}

function runClient([cmd, args]) {
  // Windows: `code` and an npm-installed `claude` are .cmd files, which only cmd starts. The arguments hold no cmd
  // metacharacter (the key is KEY_SHAPE, the URL ours), so double quotes are enough.
  // One command line, not an args array: Node warns (DEP0190) when an array goes through a shell.
  const win = process.platform === 'win32';
  const r = win
    ? spawnSync([cmd, ...args.map((a) => `"${a.replace(/"/g, '\\"')}"`)].join(' '), { encoding: 'utf8', shell: true, windowsHide: true })
    : spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true });
  if (r.error?.code === 'ENOENT' || (win && /is not recognized/.test(r.stderr ?? ''))) {
    throw new Error(`\`${cmd}\` is not on PATH: install it (or its shell command) first`);
  }
  if (r.status !== 0) throw new Error(`\`${cmd}\` failed: ${(r.stderr || r.stdout || '').trim().slice(0, 300)}`);
  return `added with \`${cmd} ${args[0]}${cmd === 'claude' ? ` ${args[1]}` : ''}\``;
}

export function registerMcp(program) {
  const mcp = program.command('mcp').description('Connect an AI client to the Vike MCP server');
  mcp
    .command('add')
    .description('Add the Vike MCP server to Cursor, VS Code, Claude Code or Gemini CLI, with this CLI\'s credential')
    .option('--cursor', 'Cursor: ~/.cursor/mcp.json')
    .option('--vscode', 'VS Code: its user profile, through `code --add-mcp`')
    .option('--claude-code', 'Claude Code: user scope, through `claude mcp add-json`')
    .option('--gemini', 'Gemini CLI: ~/.gemini/settings.json')
    .action(async (opts) => {
      if (!opts.cursor && !opts.vscode && !opts.claudeCode && !opts.gemini) {
        console.error('No client selected. Use --cursor / --vscode / --claude-code / --gemini (several at once are fine).');
        process.exitCode = 1;
        return;
      }
      let cred;
      try {
        cred = await credential();
      } catch (e) {
        console.error(`vike-data mcp add: ${e.message}`);
        process.exitCode = 1;
        return;
      }
      const url = getEndpoint();
      const steps = [
        ['cursor', () => upsertJson(join(homedir(), '.cursor', 'mcp.json'), { url, ...(cred.headers && { headers: cred.headers }) })],
        ['gemini', () => upsertJson(join(homedir(), '.gemini', 'settings.json'), { httpUrl: url, ...(cred.headers && { headers: cred.headers }) })],
        ['vscode', () => runClient(clientCommand('vscode', url, cred.headers))],
        ['claudeCode', () => runClient(clientCommand('claude', url, cred.headers))],
      ].filter(([k]) => opts[k]);
      for (const [k, step] of steps) {
        try {
          console.log(`${k}: ${step()}`);
        } catch (e) {
          console.error(`${k}: ${e.message}`);
          process.exitCode = 1;
        }
      }
      console.log(`\n${url}, ${cred.label}. Restart the client (or reload its MCP servers) to see the vike tools.`);
      if (cred.label.startsWith('anonymous')) {
        console.log('An anonymous token gives 50 requests a day; after `vike-data login` run this again for 400.');
      }
    });
}
