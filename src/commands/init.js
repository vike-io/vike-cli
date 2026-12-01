import { saveApiKey, getApiKey, describeCredential } from '../auth.js';
import { ping } from '../mcp-client.js';
import { emit } from '../format.js';
import { saveLogin } from './auth.js';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

export function registerInit(program) {
  program
    .command('init')
    .description('Interactive setup: save your API key and verify connectivity')
    .option('--api-key <key>', 'Skip the prompt by passing the key')
    .action(async (opts) => {
      let key = opts.apiKey ?? getApiKey();
      // Signed in with the browser already: nothing to ask, just verify.
      const signedIn = !key && describeCredential()?.type === 'oauth';

      if (!key && !signedIn) {
        const rl = createInterface({ input: stdin, output: stdout });
        try {
          console.log('To sign in with your browser instead, press Enter and run `vike-data login`.');
          console.log('Or get an API key at https://vike.io/account?tab=api-keys');
          key = (await rl.question('Paste your API key (vk_...): ')).trim();
        } finally {
          rl.close();
        }
      }

      if (!key && !signedIn) {
        console.error('No API key provided. Run `vike-data login` to sign in with your browser, '
          + 'or `vike-data init --api-key <key>`.');
        process.exitCode = 1;
        return;
      }

      if (key) {
        const { saved_to } = await saveLogin(() => saveApiKey(key), { type: 'api_key', value: key });
        console.log(`Saved to ${saved_to}`);
      }

      console.log('Verifying connection to data.vike.io/mcp ...');
      const { status, body } = await ping(key ? { apiKey: key } : {});
      if (status !== 200 || body?.error) {
        console.error(`Endpoint returned HTTP ${status}: ${JSON.stringify(body)}`);
        process.exitCode = 1;
        return;
      }
      const info = body?.result?.serverInfo ?? {};
      emit({
        ok: true,
        server: info.name,
        version: info.version,
        protocol: body?.result?.protocolVersion,
        next: 'Try: vike-data token search BTC',
      });
    });
}
