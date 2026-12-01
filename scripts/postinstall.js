// Postinstall — print a friendly setup hint on global install only.
//
// Three defensive guards:
// 1. Local installs (`npm i @vike-io/cli` inside a project) get nothing —
//    the hint would be noise. Only global installs (`-g`) print.
// 2. Non-TTY environments (CI, scripts, docker build) get nothing —
//    nothing in here is interactive, but defensively short-circuit so a
//    future maintainer can't accidentally prompt and hang `npm ci`.
// 3. Any error is swallowed — postinstall must NEVER break `npm install`.
//
// Honors $CI and npm's --silent / loglevel=silent.

const isGlobal = String(process.env.npm_config_global || '') === 'true';
const hasTTY = Boolean(process.stdout.isTTY) && Boolean(process.stderr.isTTY);
const isQuiet = process.env.CI ||
                process.env.npm_config_loglevel === 'silent' ||
                process.env.npm_config_loglevel === 'error';

if (!isGlobal || !hasTTY || isQuiet) {
  process.exit(0);
}

try {
  const lines = [
    '',
    '  @vike-io/cli installed.',
    '',
    '  Next steps:',
    '    vike-data token search BTC      — your first query, no account needed (50 requests a day)',
    '    vike-data login                 — sign in with your browser for 400 a day',
    '    vike-data doctor                — verify your install',
    '',
    '  Docs:    https://vike.io/data/',
    '  No browser? An API key: https://vike.io/account?tab=api-keys, then vike-data login --api-key <key>',
    '',
  ];
  process.stdout.write(lines.join('\n'));
} catch {
  // Postinstall must not fail an npm install. Swallow everything.
}
process.exit(0);
