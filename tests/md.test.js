// Each `md` subcommand must GET its /v1/marketdata route on the MCP endpoint's origin, with the
// positional argument and the given flags as the query string under the route's parameter names
// (--horizon -> horizon_h), no flag that was not given, and the key in X-API-KEY. A refusal exits 1
// with the server's own message. fetch is mocked; nothing leaves the machine.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { Command } from 'commander';
import { registerMarketdata } from '../src/commands/md.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

async function run(args, { status = 200, body = { symbol: 'BTC', rows: [] } } = {}) {
  vi.stubEnv('VIKE_API_KEY', 'vk_test');
  vi.stubEnv('VIKE_MCP_URL', 'https://mcp.invalid/mcp');
  const fetchMock = vi.fn(async () => ({
    status, ok: status < 400, text: async () => JSON.stringify(body),
  }));
  vi.stubGlobal('fetch', fetchMock);
  const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  const program = new Command();
  registerMarketdata(program);
  await program.parseAsync(['node', 'vike-data', 'md', ...args, '--json']);
  const [url, init] = fetchMock.mock.calls[0];
  return { url: new URL(url), init, printed: JSON.parse(out.mock.calls[0][0]) };
}

describe('md', () => {
  it.each([
    [['funding', 'BTC'], '/v1/marketdata/perp/funding', { symbol: 'BTC' }],
    [['funding', 'BTC', '--exchange', 'binance', '--start', '2026-11-01', '--end', '2026-11-02', '--limit', '50'],
      '/v1/marketdata/perp/funding',
      { symbol: 'BTC', exchange: 'binance', start: '2026-11-01', end: '2026-11-02', limit: '50' }],
    [['funding-now'], '/v1/marketdata/perp/funding/current', {}],
    [['funding-now', 'ETH'], '/v1/marketdata/perp/funding/current', { symbol: 'ETH' }],
    [['spreads'], '/v1/marketdata/perp/spreads', {}],
    [['spreads', 'SOL'], '/v1/marketdata/perp/spreads', { symbol: 'SOL' }],
    [['oi', 'BTC'], '/v1/marketdata/perp/oi', { symbol: 'BTC' }],
    [['oi', 'BTC', '--exchange', 'binance', '--hours', '48'], '/v1/marketdata/perp/oi',
      { symbol: 'BTC', exchange: 'binance', hours: '48' }],
    [['long-short', 'SOL'], '/v1/marketdata/perp/long-short', { symbol: 'SOL' }],
    [['long-short', 'ETH', '--exchange', 'okx', '--hours', '24'], '/v1/marketdata/perp/long-short',
      { symbol: 'ETH', exchange: 'okx', hours: '24' }],
    [['liquidations'], '/v1/marketdata/perp/liquidations', {}],
    [['liquidations', 'BTC', '--exchange', 'bybit', '--side', 'long', '--start', '2026-11-30', '--end', '1796083200',
      '--interval', '1h', '--limit', '24'], '/v1/marketdata/perp/liquidations',
      { symbol: 'BTC', exchange: 'bybit', side: 'long', start: '2026-11-30', end: '1796083200', interval: '1h',
        limit: '24' }],
    [['carry'], '/v1/marketdata/perp/carry', {}],
    [['carry', '--costs', 'fees_slippage', '--fee-bps', '4', '--slippage-bps', '2', '--horizon', '48',
      '--min-spread-pct', '0.1', '--sort', 'gross', '--limit', '20'],
      '/v1/marketdata/perp/carry',
      { costs: 'fees_slippage', fee_bps: '4', slippage_bps: '2', horizon_h: '48', min_spread_pct: '0.1',
        sort: 'gross', limit: '20' }],
  ])('%j GETs %s', async (args, path, query) => {
    const { url, init, printed } = await run(args);
    expect(url.origin).toBe('https://mcp.invalid');
    expect(url.pathname).toBe(path);
    expect(Object.fromEntries(url.searchParams)).toEqual(query);
    expect(init.method).toBeUndefined();
    expect(init.headers['X-API-KEY']).toBe('vk_test');
    expect(printed).toEqual({ symbol: 'BTC', rows: [] });
    expect(process.exitCode).toBeUndefined();
  });

  it.each([
    [400, { detail: "unknown query parameter 'x' (this endpoint accepts: costs)" },
      "HTTP 400: unknown query parameter 'x' (this endpoint accepts: costs)"],
    [422, { detail: [{ loc: ['query', 'costs'] }], error: 'costs must be none, fees or fees_slippage' },
      'HTTP 422: costs must be none, fees or fees_slippage'],
    [429, { error: { code: 'RATE_LIMITED', message: 'Rate limit exceeded', retry_after: 60 } },
      'HTTP 429: Rate limit exceeded'],
  ])('HTTP %i exits 1 with the server message', async (status, body, message) => {
    const { printed } = await run(['carry'], { status, body });
    expect(printed).toEqual({ error: message });
    expect(process.exitCode).toBe(1);
  });
});
