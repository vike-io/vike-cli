import {
  saveApiKey, saveOAuth, clearCredentials, describeCredential, readConfig, mask,
} from '../auth.js';
import { InvalidArgumentError } from 'commander';
import { browserLogin, revoke } from '../oauth.js';
import { emit } from '../format.js';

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
        emit({ ok: true, saved_to: saveApiKey(opts.apiKey) });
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
      emit({ ok: true, auth: 'oauth', saved_to: saveOAuth(oauth) });
    });
}

export function registerLogout(program) {
  program
    .command('logout')
    .description('Remove the saved API key or browser sign-in (the sign-in is revoked on vike.io too)')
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
      emit(c.type === 'oauth'
        ? { authenticated: true, auth: 'oauth', source: c.source, token: mask(c.value), expires_at: c.expires_at }
        : { authenticated: true, auth: 'api_key', source: c.source, api_key: mask(c.value) });
    });
}
