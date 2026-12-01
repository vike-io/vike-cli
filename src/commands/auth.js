import {
  saveApiKey, saveOAuth, clearCredentials, describeCredential, readConfig, mask,
} from '../auth.js';
import { browserLogin, revoke } from '../oauth.js';
import { emit } from '../format.js';

const HEADLESS_HELP = `
With no --api-key, login opens the browser: sign in on vike.io (Google, GitHub, X or email) and click Allow.
The browser then returns to http://127.0.0.1:<port> on THIS machine, and the CLI saves the sign-in to
~/.vike/config.json and refreshes it by itself. On a server with no browser, use --api-key (a key from
https://vike.io/account?tab=api-keys), or run \`vike-data login --no-browser\` there, forward the port it
prints from your computer (ssh -L <port>:127.0.0.1:<port> <server>) and open the URL on your computer.`;

export function registerLogin(program) {
  program
    .command('login')
    .description('Sign in with the browser, or save an API key (--api-key) to ~/.vike/config.json')
    .option('--api-key <key>', 'Save this API key (vk_...) instead of signing in with the browser')
    .option('--no-browser', 'Print the sign-in URL instead of opening a browser')
    .addHelpText('after', HEADLESS_HELP)
    .action(async (opts) => {
      if (opts.apiKey) {
        emit({ ok: true, saved_to: saveApiKey(opts.apiKey) });
        return;
      }
      const oauth = await browserLogin({
        saved: readConfig().oauth,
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
      const o = readConfig().oauth;
      if (o?.refresh_token) await revoke(o).catch(() => {});   // best effort: the local copy goes either way
      emit({ ok: true, cleared: clearCredentials() });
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
