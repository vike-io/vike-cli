import {
  saveApiKey, saveOAuth, clearCredentials, describeCredential, readConfig, mask,
} from '../auth.js';
import { InvalidArgumentError } from 'commander';
import { browserLogin, revoke } from '../oauth.js';
import { claimAnon } from '../mcp-client.js';
import { emit } from '../format.js';

// Saves a login, which replaces a saved anonymous token; that token's use so far is claimed for the account first
// (best effort: a failed claim does not stop the login).
export async function saveLogin(save, cred) {
  const anon = readConfig().anon_token;
  const saved_to = save();
  return anon ? { saved_to, anon_claimed: await claimAnon(anon, cred) } : { saved_to };
}

const HEADLESS_HELP = `
With no --api-key, login opens the browser: sign in on vike.io (Google, GitHub, X or email) and click Allow.
The browser then returns to http://127.0.0.1:<port> on THIS machine, and the CLI saves the sign-in to
~/.vike/config.json and refreshes it by itself. On a server with no browser, use --api-key (a key from
https://vike.io/account?tab=api-keys), or run \`vike-data login --no-browser --port 8765\` there, forward
that port from your computer (ssh -L 8765:127.0.0.1:8765 <server>) and open the URL on your computer.`;

function parsePort(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 65535) throw new InvalidArgumentError('a port number, 1-65535');
  return n;
}

// The env key wins over anything saved, so a login or logout alone does not change what commands send.
function warnEnvKey(when) {
  if (process.env.VIKE_API_KEY) {
    process.stderr.write(`Note: VIKE_API_KEY is set: commands keep using it ${when} until you unset it.\n`);
  }
}

export function registerLogin(program) {
  program
    .command('login')
    .description('Sign in with the browser, or save an API key (--api-key) to ~/.vike/config.json')
    .option('--api-key <key>', 'Save this API key (vk_...) instead of signing in with the browser')
    .option('--no-browser', 'Print the sign-in URL instead of opening a browser')
    .option('--port <n>', 'Port on 127.0.0.1 the browser returns to (default: the saved one, else any free port)',
      parsePort)
    .addHelpText('after', HEADLESS_HELP)
    .action(async (opts) => {
      if (opts.apiKey) {
        emit({ ok: true, ...await saveLogin(() => saveApiKey(opts.apiKey), { type: 'api_key', value: opts.apiKey }) });
        warnEnvKey('instead of the saved key');
        return;
      }
      warnEnvKey('instead of the browser sign-in');
      const oauth = await browserLogin({
        saved: readConfig().oauth,
        port: opts.port,
        browser: opts.browser,
        log: (line) => process.stderr.write(`${line}\n`),
      });
      process.stderr.write('Signed in.\n');
      emit({ ok: true, auth: 'oauth', ...await saveLogin(() => saveOAuth(oauth), { type: 'oauth', value: oauth.access_token }) });
    });
}

export function registerLogout(program) {
  program
    .command('logout')
    .description('Remove the saved API key, browser sign-in or anonymous token (the sign-in is revoked on vike.io too)')
    .action(async () => {
      warnEnvKey('after this logout');
      const o = readConfig().oauth;
      const out = { ok: true };
      if (o?.refresh_token) {
        out.revoked = await revoke(o);     // the local copy goes either way
        if (!out.revoked) {
          process.stderr.write('Could not revoke the sign-in on vike.io. Revoke "vike-data CLI" under Connected Apps '
            + 'at https://vike.io/account?tab=api-keys\n');
        }
      }
      out.cleared = clearCredentials();
      emit(out);
    });
}

export function registerWhoami(program) {
  program
    .command('whoami')
    .description('Show which credential is in use (truncated)')
    .action(() => {
      const c = describeCredential();
      if (!c) {
        emit({ authenticated: false });
        return;
      }
      emit({
        oauth: { authenticated: true, auth: 'oauth', source: c.source, token: mask(c.value), expires_at: c.expires_at },
        // remaining_today: from the last response today; absent before the first one
        anon: {
          authenticated: true, auth: 'anonymous', source: c.source, token: mask(c.value), remaining_today: c.remaining_today,
        },
        api_key: { authenticated: true, auth: 'api_key', source: c.source, api_key: mask(c.value) },
      }[c.type]);
    });
}
