import {
  describeCredential, requireCredential, getEndpoint, mask,
} from '../auth.js';
import { ping, listTools } from '../mcp-client.js';

export function registerDoctor(program) {
  program
    .command('doctor')
    .description('Diagnose CLI setup, endpoint reachability, and tool availability')
    .action(async () => {
      const checks = [];

      // 1. Node version: package.json engines is >=22.12.0
      const nodeVer = process.version;
      const [major, minor] = process.versions.node.split('.').map(Number);
      checks.push({
        name: 'Node runtime',
        ok: major > 22 || (major === 22 && minor >= 12),
        detail: `${nodeVer} (need >= 22.12.0)`,
      });

      // 2. Credential (read only: the connectivity check below refreshes a browser sign-in when due). None: a free
      // anonymous token now, as any command would.
      let credError;
      const cred = describeCredential()
        ?? await requireCredential().catch((err) => { credError = err.message; return null; });
      const kind = { oauth: 'browser sign-in', anon: 'anonymous token', api_key: 'API key' }[cred?.type];
      const left = cred?.remaining_today === undefined ? '' : `, ${cred.remaining_today} requests left today`;
      checks.push({
        name: 'Credential',
        ok: Boolean(cred),
        detail: cred ? `${kind} ${mask(cred.value)} (source: ${cred.source}${left})` : credError,
      });

      // 3. Endpoint
      const endpoint = getEndpoint();
      checks.push({
        name: 'Endpoint URL',
        ok: true,
        detail: endpoint,
      });

      // 4. Connectivity — HTTP 200 means endpoint up; auth error is separate concern. No credential: not tried, so a
      // refused anonymous token is not asked for twice.
      try {
        if (!cred) throw new Error('Skipped (no credential)');
        const { status, body } = await ping();
        const reachable = status === 200;
        const authed = reachable && !body.error;
        let detail;
        if (authed) {
          detail = `OK · server=${body?.result?.serverInfo?.name ?? '?'} v${body?.result?.serverInfo?.version ?? '?'}`;
        } else if (reachable) {
          detail = `Endpoint reachable; ${body?.error?.message ?? 'no auth'}`;
        } else {
          detail = `HTTP ${status} · ${JSON.stringify(body).slice(0, 200)}`;
        }
        checks.push({ name: 'MCP connectivity', ok: reachable, detail });
      } catch (err) {
        checks.push({ name: 'MCP connectivity', ok: false, detail: err.message });
      }

      // 5. Tool list (requires auth)
      if (cred) {
        try {
          const tools = await listTools();
          checks.push({
            name: 'Tool registry',
            ok: tools.length > 0,
            detail: `${tools.length} tools available`,
          });
        } catch (err) {
          checks.push({ name: 'Tool registry', ok: false, detail: err.message });
        }
      } else {
        checks.push({ name: 'Tool registry', ok: false, detail: 'Skipped (not signed in)' });
      }

      // Render
      const PASS = '✔';
      const FAIL = '✗';
      for (const c of checks) {
        const mark = c.ok ? PASS : FAIL;
        console.log(`${mark}  ${c.name.padEnd(20)} ${c.detail}`);
      }
      const failed = checks.filter((c) => !c.ok).length;
      if (failed > 0) {
        console.log(`\n${failed} check(s) failed.`);
        process.exitCode = 1;
      } else {
        console.log('\nAll checks passed. Try: vike-data token search BTC');
      }
    });
}
