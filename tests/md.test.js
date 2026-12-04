// Each `md` subcommand must GET its /v1/marketdata route on the MCP endpoint's origin, with the
// positional argument and the given flags as the query string under the route's parameter names
// (--horizon -> horizon_h), no flag that was not given, and the key in X-API-KEY. A refusal exits 1
// with the server's own message. fetch is mocked; nothing leaves the machine.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { Command } from 'commander';
import { registerMarketdata, markLegs, flowTable, venueFirst, moversRows } from '../src/commands/md.js';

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
    [['funding', 'xyz:NVDA'], '/v1/marketdata/perp/funding', { symbol: 'xyz:NVDA' }],
    [['funding', 'BTC', '--exchange', 'binance', '--start', '2026-11-01', '--end', '2026-11-02', '--limit', '50'],
      '/v1/marketdata/perp/funding',
      { symbol: 'BTC', exchange: 'binance', start: '2026-11-01', end: '2026-11-02', limit: '50' }],
    [['funding-now'], '/v1/marketdata/perp/funding/current', {}],
    [['funding-now', 'ETH'], '/v1/marketdata/perp/funding/current', { symbol: 'ETH' }],
    [['spreads'], '/v1/marketdata/perp/spreads', {}],
    [['spreads', 'SOL'], '/v1/marketdata/perp/spreads', { symbol: 'SOL' }],
    [['spreads-history', 'BTC', '--a', 'binance', '--b', 'okx'], '/v1/marketdata/perp/spreads/history',
      { symbol: 'BTC', exchange_a: 'binance', exchange_b: 'okx' }],
    [['spreads-history', 'ETH', '--a', 'bybit', '--b', 'binance', '--market-a', 'perp', '--market-b', 'spot',
      '--interval', '4h', '--start', '2026-11-01', '--end', '1796083200'], '/v1/marketdata/perp/spreads/history',
      { symbol: 'ETH', exchange_a: 'bybit', exchange_b: 'binance', market_a: 'perp', market_b: 'spot', interval: '4h',
        start: '2026-11-01', end: '1796083200' }],
    [['oi', 'BTC'], '/v1/marketdata/perp/oi', { symbol: 'BTC' }],
    [['oi', 'BTC', '--exchange', 'binance', '--hours', '48'], '/v1/marketdata/perp/oi',
      { symbol: 'BTC', exchange: 'binance', hours: '48' }],
    [['oi', 'BTC', '--hours', '8760', '--interval', '1d'], '/v1/marketdata/perp/oi',
      { symbol: 'BTC', hours: '8760', interval: '1d' }],
    [['oi', 'ETH', '--start', '2026-11-01', '--end', '1796083200', '--interval', '4h'], '/v1/marketdata/perp/oi',
      { symbol: 'ETH', start: '2026-11-01', end: '1796083200', interval: '4h' }],
    [['long-short', 'SOL'], '/v1/marketdata/perp/long-short', { symbol: 'SOL' }],
    [['long-short', 'BTC', '--exchange', 'binance', '--start', '2026-11-01T08:00:00Z', '--interval', '1h'],
      '/v1/marketdata/perp/long-short',
      { symbol: 'BTC', exchange: 'binance', start: '2026-11-01T08:00:00Z', interval: '1h' }],
    [['long-short', 'ETH', '--exchange', 'okx', '--hours', '24'], '/v1/marketdata/perp/long-short',
      { symbol: 'ETH', exchange: 'okx', hours: '24' }],
    [['liquidations'], '/v1/marketdata/perp/liquidations', {}],
    [['liquidations', 'BTC', '--exchange', 'bybit', '--side', 'long', '--start', '2026-11-30', '--end', '1796083200',
      '--interval', '1h', '--limit', '24'], '/v1/marketdata/perp/liquidations',
      { symbol: 'BTC', exchange: 'bybit', side: 'long', start: '2026-11-30', end: '1796083200', interval: '1h',
        limit: '24' }],
    [['funding-oi'], '/v1/marketdata/perp/funding/oi-weighted', {}],
    [['funding-oi', 'ETH', '--limit', '5'], '/v1/marketdata/perp/funding/oi-weighted', { symbol: 'ETH', limit: '5' }],
    [['options-flow'], '/v1/marketdata/options/flow', {}],
    [['options-flow', 'ETH', '--by', 'time', '--interval', '4h', '--start', '2026-11-01', '--end', '1796083200',
      '--expiry', '2026-12-26', '--limit', '100'], '/v1/marketdata/options/flow',
      { symbol: 'ETH', by: 'time', interval: '4h', start: '2026-11-01', end: '1796083200', expiry: '2026-12-26',
        limit: '100' }],
    [['options-skew'], '/v1/marketdata/options/skew', {}],
    [['options-skew', 'ETH', '--tenor', '30', '--start', '2026-12-01', '--end', '1796083200', '--limit', '48'],
      '/v1/marketdata/options/skew', { currency: 'ETH', tenor: '30', start: '2026-12-01', end: '1796083200', limit: '48' }],
    [['options-dvol', 'BTC', '--start', '2026-11-01', '--limit', '24'], '/v1/marketdata/options/dvol',
      { currency: 'BTC', start: '2026-11-01', limit: '24' }],
    [['oi-movers'], '/v1/marketdata/perp/oi/movers', {}],
    [['oi-movers', '--window', '24h', '--min-oi-usd', '50000000', '--limit', '5'], '/v1/marketdata/perp/oi/movers',
      { window: '24h', min_oi_usd: '50000000', limit: '5' }],
    [['basis'], '/v1/marketdata/futures/basis', {}],
    [['basis', 'BTC', '--exchange', 'deribit', '--ref', 'perp', '--sort', 'expiry', '--limit', '10'],
      '/v1/marketdata/futures/basis', { symbol: 'BTC', exchange: 'deribit', ref: 'perp', sort: 'expiry', limit: '10' }],
    [['carry'], '/v1/marketdata/perp/carry', {}],
    [['carry', '--legs', 'perp_spot', '--direction', 'convergence', '--costs', 'fees_slippage', '--fee-bps', '4',
      '--slippage-bps', '2', '--horizon', '48', '--min-spread-pct', '0.1', '--sort', 'gross', '--limit', '20'],
      '/v1/marketdata/perp/carry',
      { legs: 'perp_spot', direction: 'convergence', costs: 'fees_slippage', fee_bps: '4', slippage_bps: '2',
        horizon_h: '48', min_spread_pct: '0.1', sort: 'gross', limit: '20' }],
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
    [403, { detail: 'DVOL history on the Free plan covers the last 30 days: start at or after it, or read the whole history with a paid plan' },
      'HTTP 403: DVOL history on the Free plan covers the last 30 days: start at or after it, or read the whole history with a paid plan'],
  ])('HTTP %i exits 1 with the server message', async (status, body, message) => {
    const { printed } = await run(['carry'], { status, body });
    expect(printed).toEqual({ error: message });
    expect(process.exitCode).toBe(1);
  });
});

describe('markLegs (the table view; --json is untouched)', () => {
  it('marks a capped rate and shows the interval as published, on both legs of a carry row', () => {
    expect(markLegs({
      symbol: 'X', long_venue: 'aster', long_market: 'perp', long_funding_rate: 0.002, long_interval_h: 4,
      long_interval_src: 'venue', long_capped: true, short_venue: 'okx', short_market: 'spot',
      short_funding_rate: null, short_interval_h: null, short_interval_src: null, short_capped: null, net_apr: 0.3,
    })).toEqual({
      symbol: 'X', long_venue: 'aster', long_market: 'perp', long_funding_rate: '0.002 capped', long_interval_h: '4h',
      short_venue: 'okx', short_market: 'spot', short_funding_rate: null, short_interval_h: null, net_apr: 0.3,
    });
  });

  it('says "assumed" for a default interval, and leaves an uncapped rate a number', () => {
    expect(markLegs({ exchange: 'gate', funding_rate: 0.0001, interval_h: 8, interval_src: 'default', capped: false }))
      .toEqual({ exchange: 'gate', funding_rate: 0.0001, interval_h: '8h assumed' });
  });

  it('marks the daily percent of an arbitrage row', () => {
    expect(markLegs({ symbol: 'Y', long_daily_pct: -0.3, long_interval_h: 1, long_interval_src: 'fixed',
      long_capped: true, short_daily_pct: 0.2, short_interval_h: 8, short_interval_src: 'venue', short_capped: false }))
      .toEqual({ symbol: 'Y', long_daily_pct: '-0.3 capped', long_interval_h: '1h', short_daily_pct: 0.2,
        short_interval_h: '8h' });
  });

  it('puts a venue\'s market status and delist date after its name, and drops the null pair', () => {
    expect(markLegs({ exchange: 'binance', funding_rate: 0.0001, avg_apr_7d: 0.1, cum_7d: 0.002, oi_usd: 5e9,
      market_status: 'delisting', delist_ts: 1796688000 }))
      .toEqual({ exchange: 'binance (delisting 2026-12-08)', funding_rate: 0.0001, avg_apr_7d: 0.1, cum_7d: 0.002,
        oi_usd: 5e9 });
    expect(markLegs({ symbol: 'Z', long_venue: 'bybit', long_market_status: 'reduce_only', long_delist_ts: null,
      short_venue: 'okx', short_market_status: null, short_delist_ts: null }))
      .toEqual({ symbol: 'Z', long_venue: 'bybit (reduce_only)', short_venue: 'okx' });
    expect(markLegs({ symbol: 'W', buy_exchange: 'gate', buy_market_status: null, buy_delist_ts: 1796688000,
      sell_exchange: 'kucoin', sell_market_status: null, sell_delist_ts: null }))
      .toEqual({ symbol: 'W', buy_exchange: 'gate (delisting 2026-12-08)', sell_exchange: 'kucoin' });
  });
});

describe('venueFirst (the funding table view; --json is untouched)', () => {
  it('puts venue_symbol right after exchange', () => {
    expect(Object.keys(venueFirst({ ts: 1, exchange: 'hyperliquid', rate: 0.0001, venue_symbol: 'xyz:NVDA' })))
      .toEqual(['ts', 'exchange', 'venue_symbol', 'rate']);
  });

  it('leaves a row without venue_symbol or exchange as it is (an arbitrage pair)', () => {
    const row = { symbol: 'BTC', long_exchange: 'okx', short_exchange: 'gate' };
    expect(venueFirst(row)).toBe(row);
  });
});

describe('flowTable (the options-flow table view; --json is untouched)', () => {
  const flow = (o) => ({ trades: 1, call_volume: 2, put_volume: 3, put_call_ratio: 1.5, call_premium_usd: 10,
    put_premium_usd: 20, put_call_premium_ratio: 2, call_net_premium_usd: -4, put_net_premium_usd: 6,
    net_premium_usd: 2, ...o });
  const shown = (o) => ({ trades: 1, put_call_ratio: 1.5, call_premium_usd: 10, put_premium_usd: 20,
    call_net_premium_usd: -4, put_net_premium_usd: 6, net_premium_usd: 2, ...o });

  it('one row per expiry, then the total labelled "total"', () => {
    expect(flowTable({ symbol: 'BTC', by: 'expiry', notes: [], total: flow({ trades: 9 }),
      expiries: [flow({ expiry: '2026-12-05' })] }))
      .toEqual([shown({ expiry: '2026-12-05' }), shown({ expiry: 'total', trades: 9 })]);
  });

  it('one row per bucket by ts with --by time, a null ratio kept', () => {
    expect(flowTable({ symbol: 'SOL', by: 'time', interval: '1h', total: flow({ put_call_ratio: null }),
      buckets: [flow({ ts: 1796083200, put_call_ratio: null })] }))
      .toEqual([shown({ ts: 1796083200, put_call_ratio: null }), shown({ ts: 'total', put_call_ratio: null })]);
  });

  it('with no rows, the whole answer, so its notes show', () => {
    const r = { symbol: 'BTC', by: 'expiry', notes: ['no trades'], total: flow({ trades: 0 }), expiries: [] };
    expect(flowTable(r)).toBe(r);
  });
});

describe('moversRows (the oi-movers table view; --json is untouched)', () => {
  it('rising then falling, each row marked by its side', () => {
    expect(moversRows({ window: '4h', rising: [{ symbol: 'A', oi_usd: 2 }], falling: [{ symbol: 'B', oi_usd: 1 }] }))
      .toEqual([{ side: 'rising', symbol: 'A', oi_usd: 2 }, { side: 'falling', symbol: 'B', oi_usd: 1 }]);
  });

  it('with no rows, the whole answer, so its note shows', () => {
    const r = { window: '4h', rising: [], falling: [], note: 'no venue printed in the last hour' };
    expect(moversRows(r)).toBe(r);
  });
});

describe('md spreads-history', () => {
  it('refuses to run without --b, before any request', async () => {
    vi.stubEnv('VIKE_API_KEY', 'vk_test');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const program = new Command().exitOverride().configureOutput({ writeErr: () => {} });
    registerMarketdata(program);
    await expect(program.parseAsync(['node', 'vike-data', 'md', 'spreads-history', 'BTC', '--a', 'binance']))
      .rejects.toMatchObject({ code: 'commander.missingMandatoryOptionValue' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
