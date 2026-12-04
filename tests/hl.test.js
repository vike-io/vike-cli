// `hl market --view funding_rates` must be offered and must send the flags that view takes on
// MCP (symbol sort order start end limit cursor); so must `hl orders --view book`, the open view's
// cohort and market flags, and the walls, order_stats, squeeze and book_cohorts views' flags.
// fetch is mocked; nothing leaves the machine.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { Command } from 'commander';
import { registerHl, heatmapRows } from '../src/commands/hl.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

function hlProgram() {
  const program = new Command();
  registerHl(program);
  return program;
}

async function run(args) {
  vi.stubEnv('VIKE_API_KEY', 'vk_test');
  vi.stubEnv('VIKE_MCP_URL', 'https://mcp.invalid/mcp');
  const fetchMock = vi.fn(async () => ({
    status: 200,
    text: async () => JSON.stringify({
      jsonrpc: '2.0', id: 1,
      result: { content: [{ type: 'text', text: JSON.stringify({ data: [] }) }] },
    }),
  }));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  await hlProgram().parseAsync(['node', 'vike-data', 'hl', ...args]);
  return JSON.parse(fetchMock.mock.calls[0][1].body);
}

describe('hl market --view funding_rates', () => {
  it('sends every flag of the view to hl_market', async () => {
    const body = await run([
      'market', '--view', 'funding_rates', '--symbol', 'xyz:CL', '--sort', 'rate', '--order', 'asc',
      '--start', '2026-11-01T00:00:00Z', '--end', '2026-11-02T00:00:00Z',
      '--limit', '24', '--cursor', 'c1', '--json',
    ]);
    expect(body.params.name).toBe('hl_market');
    expect(body.params.arguments).toEqual({
      view: 'funding_rates', symbol: 'xyz:CL', sort: 'rate', order: 'asc',
      start: '2026-11-01T00:00:00Z', end: '2026-11-02T00:00:00Z', limit: '24', cursor: 'c1',
    });
  });

  it('lists the view in the help', () => {
    const market = hlProgram().commands.find((c) => c.name() === 'hl')
      .commands.find((c) => c.name() === 'market');
    expect(market.helpInformation()).toContain('funding_rates');
  });

  it('sends the open-interest floor as min_oi_usd, 0 included', async () => {
    const body = await run(['market', '--view', 'funding_rates', '--sort', 'abs_rate', '--min-oi-usd', '0', '--json']);
    expect(body.params.arguments).toEqual({ view: 'funding_rates', sort: 'abs_rate', min_oi_usd: '0' });
  });
});

describe('hl leverage-changes', () => {
  it('sends the size floor as min_usd', async () => {
    const body = await run(['leverage-changes', '--change', 'up', '--min-usd', '1000000', '--json']);
    expect(body.params.name).toBe('hl_leverage_changes');
    expect(body.params.arguments).toEqual({ change: 'up', min_usd: '1000000' });
  });
});

describe('hl orders', () => {
  it('--view book sends symbol, at, market, side and levels to hl_orders', async () => {
    const body = await run([
      'orders', '--view', 'book', '--symbol', 'HYPE/USDC', '--market', 'spot', '--at', '2026-11-13T09:00:00Z',
      '--side', 'bid', '--levels', '20', '--json',
    ]);
    expect(body.params.name).toBe('hl_orders');
    expect(body.params.arguments).toEqual({
      view: 'book', symbol: 'HYPE/USDC', market: 'spot', at: '2026-11-13T09:00:00Z', side: 'bid', levels: '20',
    });
  });

  it('--view open sends --cohort-axis and --cohort with --market', async () => {
    const body = await run([
      'orders', '--view', 'open', '--symbol', 'BTC', '--market', 'perp', '--cohort-axis', 'size', '--cohort', 'whale',
      '--limit', '50', '--json',
    ]);
    expect(body.params.arguments).toEqual({
      view: 'open', symbol: 'BTC', market: 'perp', cohort_axis: 'size', cohort: 'whale', limit: '50',
    });
  });

  it('lists the book view and its flags in the help', () => {
    const orders = hlProgram().commands.find((c) => c.name() === 'hl')
      .commands.find((c) => c.name() === 'orders');
    const help = orders.helpInformation();
    for (const s of ['book', '--market', '--side', '--levels', '--cohort-axis']) expect(help).toContain(s);
  });

  it('--view walls sends symbol, wallet, window, min_usd, kind, outcome, market, touch_bps, limit and cursor', async () => {
    const body = await run([
      'orders', '--view', 'walls', '--symbol', 'BTC', '--wallet', '0x1111111111111111111111111111111111111111',
      '--from', '2026-11-12T00:00:00Z', '--to', '2026-11-13T00:00:00Z', '--min-usd', '2000000', '--kind', 'resting',
      '--outcome', 'pulled', '--market', 'perp', '--touch-bps', '25', '--limit', '100', '--cursor', 'c1', '--json',
    ]);
    expect(body.params.name).toBe('hl_orders');
    expect(body.params.arguments).toEqual({
      view: 'walls', symbol: 'BTC', wallet: '0x1111111111111111111111111111111111111111',
      from: '2026-11-12T00:00:00Z', to: '2026-11-13T00:00:00Z', min_usd: '2000000', kind: 'resting',
      outcome: 'pulled', market: 'perp', touch_bps: '25', limit: '100', cursor: 'c1',
    });
  });

  it('--view order_stats sends address, window, min_usd and market', async () => {
    const body = await run([
      'orders', '--view', 'order_stats', '--address', '0x1111111111111111111111111111111111111111',
      '--from', '2026-11-06T00:00:00Z', '--to', '2026-11-13T00:00:00Z', '--min-usd', '100000', '--market', 'spot',
      '--json',
    ]);
    expect(body.params.arguments).toEqual({
      view: 'order_stats', address: '0x1111111111111111111111111111111111111111',
      from: '2026-11-06T00:00:00Z', to: '2026-11-13T00:00:00Z', min_usd: '100000', market: 'spot',
    });
  });

  it('--view squeeze sends symbol, at, step_bps, range_pct, cohort_axis and cohort', async () => {
    const body = await run([
      'orders', '--view', 'squeeze', '--symbol', 'ETH', '--at', '2026-11-13T09:00:00Z', '--step-bps', '50',
      '--range-pct', '10', '--cohort-axis', 'size', '--cohort', 'whale', '--json',
    ]);
    expect(body.params.arguments).toEqual({
      view: 'squeeze', symbol: 'ETH', at: '2026-11-13T09:00:00Z', step_bps: '50', range_pct: '10',
      cohort_axis: 'size', cohort: 'whale',
    });
  });

  it('--view book_cohorts sends symbol, window, cohort_axis, band_bps, interval and market', async () => {
    const body = await run([
      'orders', '--view', 'book_cohorts', '--symbol', 'BTC', '--from', '2026-11-12T00:00:00Z',
      '--to', '2026-11-13T00:00:00Z', '--cohort-axis', 'size', '--band-bps', '1000', '--interval', '5m',
      '--market', 'perp', '--json',
    ]);
    expect(body.params.arguments).toEqual({
      view: 'book_cohorts', symbol: 'BTC', from: '2026-11-12T00:00:00Z', to: '2026-11-13T00:00:00Z',
      cohort_axis: 'size', band_bps: '1000', interval: '5m', market: 'perp',
    });
  });

  it('lists the walls, order_stats, squeeze and book_cohorts views and their flags in the help', () => {
    const orders = hlProgram().commands.find((c) => c.name() === 'hl')
      .commands.find((c) => c.name() === 'orders');
    const help = orders.helpInformation();
    for (const s of ['walls', 'order_stats', 'squeeze', 'book_cohorts', '--min-usd', '--kind', '--outcome',
      '--touch-bps', '--band-bps', '--interval']) expect(help).toContain(s);
  });
});

// The HIP-3 board and one market's history are REST GETs (/v1/hyperliquid/hip-3), not MCP tools.
async function runRest(args, pages) {
  vi.stubEnv('VIKE_API_KEY', 'vk_test');
  vi.stubEnv('VIKE_MCP_URL', 'https://mcp.invalid/mcp');
  const fetchMock = vi.fn();
  for (const p of pages) fetchMock.mockResolvedValueOnce({ status: 200, ok: true, text: async () => JSON.stringify(p) });
  vi.stubGlobal('fetch', fetchMock);
  const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  await hlProgram().parseAsync(['node', 'vike-data', 'hl', ...args, '--json']);
  const urls = fetchMock.mock.calls.map(([u]) => new URL(u));
  return { urls, queries: urls.map((u) => Object.fromEntries(u.searchParams)), printed: JSON.parse(out.mock.calls[0][0]) };
}

describe('hl hip3', () => {
  it('GETs the board with its flags', async () => {
    const { urls, queries } = await runRest(['hip3', '--category', 'stock,etf', '--sort', 'abs_basis', '--limit', '20'],
      [{ items: [] }]);
    expect(urls[0].pathname).toBe('/v1/hyperliquid/hip-3');
    expect(queries[0]).toEqual({ category: 'stock,etf', sort: 'abs_basis', limit: '20' });
  });

  it('sends the open-interest floor as min_oi_usd', async () => {
    const { queries } = await runRest(['hip3', '--sort', 'rate', '--min-oi-usd', '0'], [{ items: [] }]);
    expect(queries[0]).toEqual({ sort: 'rate', min_oi_usd: '0' });
  });
});

describe('hl hip3-history', () => {
  const page = (ts, nextCursor) => ({ market: 'xyz:NVDA', interval: '1d', items: [{ ts }], nextCursor });

  it('one page: the market as typed (dex lower case) and the flags given', async () => {
    const { urls, queries, printed } = await runRest(
      ['hip3-history', 'xyz:NVDA', '--interval', '1d', '--start', '2026-11-01', '--end', '2026-12-01', '--limit', '10'],
      [page('a', 'c1')]);
    expect(urls).toHaveLength(1);
    expect(urls[0].pathname).toBe('/v1/hyperliquid/hip-3/history');
    expect(queries[0]).toEqual({ market: 'xyz:NVDA', interval: '1d', start: '2026-11-01', end: '2026-12-01', limit: '10' });
    expect(printed.nextCursor).toBe('c1');
  });

  it('--all follows nextCursor to null with 1000-bucket pages, the same query each time', async () => {
    const { queries, printed } = await runRest(['hip3-history', 'xyz:NVDA', '--interval', '1h', '--all'],
      [page('a', 'c1'), page('b', 'c2'), page('c', null)]);
    expect(queries).toEqual([
      { market: 'xyz:NVDA', interval: '1h', limit: '1000' },
      { market: 'xyz:NVDA', interval: '1h', limit: '1000', cursor: 'c1' },
      { market: 'xyz:NVDA', interval: '1h', limit: '1000', cursor: 'c2' },
    ]);
    expect(printed.items.map((i) => i.ts)).toEqual(['a', 'b', 'c']);
    expect(printed.nextCursor).toBeNull();
  });

  it('--all stops when a page hands back the cursor it was sent', async () => {
    const { queries } = await runRest(['hip3-history', 'xyz:NVDA', '--all', '--limit', '5'],
      [page('a', 'c1'), page('b', 'c1')]);
    expect(queries).toHaveLength(2);
    expect(queries[1]).toEqual({ market: 'xyz:NVDA', limit: '5', cursor: 'c1' });
  });

  it('says in the help that each page is billed', () => {
    const cmd = hlProgram().commands.find((c) => c.name() === 'hl').commands.find((c) => c.name() === 'hip3-history');
    expect(cmd.options.find((o) => o.long === '--all').description).toContain('each page is one billed request');
  });
});

describe('hl liquidations --view heatmap (history)', () => {
  it('sends the history flags to hl_liquidations under their parameter names', async () => {
    const body = await run([
      'liquidations', '--view', 'heatmap', '--symbol', 'BTC', '--start', '2026-12-01T00:00:00Z', '--interval', '4h',
      '--cohort', 'whales', '--leverage-band', 'over_20x', '--step-pct', '1.0', '--json',
    ]);
    expect(body.params.name).toBe('hl_liquidations');
    expect(body.params.arguments).toEqual({
      view: 'heatmap', symbol: 'BTC', start: '2026-12-01T00:00:00Z', interval: '4h', cohort: 'whales',
      leverage_band: 'over_20x', step_pct: '1.0',
    });
  });

  it('the table: one row per step and non-empty bin; any other answer as served', () => {
    const bin = (lo, l, s) => ({ price_low: lo, price_high: lo + 1, long_usd: l, short_usd: s });
    expect(heatmapRows({ symbol: 'BTC', levels: [
      { ts: 't1', snapshot_ts: 's1', mark_price: 100, bins: [bin(90, 5, 0), bin(95, 0, 0), bin(105, 0, 7)] },
    ] })).toEqual([
      { ts: 't1', mark_price: 100, ...bin(90, 5, 0) }, { ts: 't1', mark_price: 100, ...bin(105, 0, 7) },
    ]);
    const now = { symbol: 'BTC', bins: [] };
    expect(heatmapRows(now)).toBe(now);
    const empty = { symbol: 'BTC', levels: [], note: 'no levels' };
    expect(heatmapRows(empty)).toBe(empty);
  });
});

describe('hl oi-flow, revisions (paged REST)', () => {
  const page = (ts, nextCursor) => ({ symbol: 'BTC', items: [{ ts }], nextCursor });

  it('oi-flow: the symbol in the path, the flags as the query', async () => {
    const { urls, queries } = await runRest(['oi-flow', 'xyz:SP500', '--interval', '4h', '--start', '2026-11-01',
      '--limit', '24'], [page('a', 'c1')]);
    expect(urls[0].pathname).toBe('/v1/hyperliquid/symbols/xyz%3ASP500/oi-flow');
    expect(queries[0]).toEqual({ interval: '4h', start: '2026-11-01', limit: '24' });
  });

  it('oi-flow --all follows nextCursor with 1000-bucket pages', async () => {
    const { queries, printed } = await runRest(['oi-flow', 'BTC', '--all'], [page('a', 'c1'), page('b', null)]);
    expect(queries).toEqual([{ limit: '1000' }, { limit: '1000', cursor: 'c1' }]);
    expect(printed.items.map((i) => i.ts)).toEqual(['a', 'b']);
    expect(printed.nextCursor).toBeNull();
  });

  it('revisions: the date and filters as the query; --all pages of 10000', async () => {
    const { urls, queries } = await runRest(['revisions', '2026-12-04', '--series', 'labels', '--key', '0xab', '--all'],
      [page('a', 'c1'), page('b', null)]);
    expect(urls[0].pathname).toBe('/v1/hyperliquid/revisions');
    expect(queries).toEqual([
      { date: '2026-12-04', series: 'labels', key: '0xab', limit: '10000' },
      { date: '2026-12-04', series: 'labels', key: '0xab', limit: '10000', cursor: 'c1' },
    ]);
  });
});

describe('hl oi-movers, cross-margin', () => {
  it('oi-movers GETs /v1/hyperliquid/oi-movers with min_oi_usd', async () => {
    const { urls, queries } = await runRest(['oi-movers', '--window', '4h', '--min-oi-usd', '0', '--limit', '5'],
      [{ rising: [], falling: [] }]);
    expect(urls[0].pathname).toBe('/v1/hyperliquid/oi-movers');
    expect(queries[0]).toEqual({ window: '4h', min_oi_usd: '0', limit: '5' });
  });

  it('cross-margin GETs /v1/hyperliquid/liquidations/cross-margin with at and a negative move', async () => {
    const { urls, queries } = await runRest(['cross-margin', '--at', '2026-12-04T20:00:00Z', '--move', '-10'],
      [{ scenarios: [] }]);
    expect(urls[0].pathname).toBe('/v1/hyperliquid/liquidations/cross-margin');
    expect(queries[0]).toEqual({ at: '2026-12-04T20:00:00Z', move: '-10' });
  });

  it('a Free-plan refusal (403) exits 1 with the server\'s message', async () => {
    vi.stubEnv('VIKE_API_KEY', 'vk_test');
    vi.stubEnv('VIKE_MCP_URL', 'https://mcp.invalid/mcp');
    const detail = 'Free accounts get the last 30 days of the open-interest flow; the full history comes with a paid plan';
    vi.stubGlobal('fetch', vi.fn(async () => ({ status: 403, ok: false, text: async () => JSON.stringify({ detail }) })));
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    await hlProgram().parseAsync(['node', 'vike-data', 'hl', 'oi-flow', 'BTC', '--start', '2026-10-01', '--json']);
    expect(JSON.parse(out.mock.calls[0][0])).toEqual({ error: `HTTP 403: ${detail}` });
    expect(process.exitCode).toBe(1);
  });
});

describe('hl copy-sim', () => {
  const W = '0x' + 'ab'.repeat(20);
  const answer = {
    wallet: W, start: '2026-11-01T00:00:00Z', end: '2026-12-01T00:00:00Z', delay: '5m', ratio: 0.5,
    ratio_source: 'capital / leader account value at start',
    leader: { pnl: 1000, return_pct: 5, trades: 40, fees: 12, funding: -3, fills: 90, equity_start: 20000 },
    copier: { capital: 10000, pnl: 400, return_pct: 4, max_drawdown_pct: 2.5, trades: 38, fees: 9, funding: -1.5,
              slippage: 4, liquidated_at: null },
    capture_ratio: 0.8,
    caveats: { price_resolution: '1m', position_jumps: 0, max_leverage_assumed: ['xyz:TSLA'], method: ['a', 'b'] },
  };

  it('GETs /wallets/{address}/copy-sim with the flags under the API names; unset flags not sent', async () => {
    const { urls, queries, printed } = await runRest(['copy-sim', W, '--start', '2026-11-01', '--symbols', 'BTC,xyz:TSLA',
      '--capital', '5000', '--delay', '1h', '--slippage-bps', '5', '--fee-bps', '3.5', '--leverage', '3'], [answer]);
    expect(urls[0].pathname).toBe(`/v1/hyperliquid/wallets/${W}/copy-sim`);
    expect(queries[0]).toEqual({ start: '2026-11-01', symbols: 'BTC,xyz:TSLA', capital: '5000', delay: '1h',
      slippage_bps: '5', fee_bps: '3.5', leverage: '3' });
    expect(printed).toEqual(answer);
  });

  it('the table: leader vs copier, capture_ratio, the caveats that say something', async () => {
    vi.stubEnv('VIKE_API_KEY', 'vk_test');
    vi.stubEnv('VIKE_MCP_URL', 'https://mcp.invalid/mcp');
    vi.stubGlobal('fetch', vi.fn(async () => ({ status: 200, ok: true, text: async () => JSON.stringify(answer) })));
    const lines = [];
    vi.spyOn(console, 'log').mockImplementation((s) => lines.push(String(s)));
    const tty = process.stdout.isTTY;
    process.stdout.isTTY = true;
    try { await hlProgram().parseAsync(['node', 'vike-data', 'hl', 'copy-sim', W]); } finally { process.stdout.isTTY = tty; }
    const text = lines.join('\n');
    expect(text).toMatch(/metric\s+leader\s+copier/);
    expect(text).toMatch(/pnl\s+1\.00K\s+400/);
    expect(text).toMatch(/liquidated_at\s+never/);
    expect(text).toContain('capture_ratio: 0.8');
    expect(text).toContain('max_leverage_assumed: xyz:TSLA');
    expect(text).not.toContain('position_jumps');
  });

  it('an anonymous token refused: exit code 3', async () => {
    vi.stubEnv('VIKE_API_KEY', 'vk_test');
    vi.stubEnv('VIKE_MCP_URL', 'https://mcp.invalid/mcp');
    vi.stubGlobal('fetch', vi.fn(async () => ({
      status: 429, ok: false, text: async () => JSON.stringify({ error: 'anon_daily_limit', message: 'limit' }),
    })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    await hlProgram().parseAsync(['node', 'vike-data', 'hl', 'copy-sim', W, '--json']);
    expect(process.exitCode).toBe(3);
  });
});
