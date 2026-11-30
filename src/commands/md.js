import { addTool } from './tool-command.js';

// Each subcommand is one GET of the REST namespace /v1/marketdata (not an MCP tool): the flags are
// exactly its query parameters (the server refuses any other with a 400), and --json prints the
// route's body as served.
export function registerMarketdata(program) {
  const cmd = program
    .command('marketdata')
    .alias('md')
    .description('CEX perp market data from the REST API /v1/marketdata: funding history and now, spreads, open interest, long/short, liquidations, carry screener');

  const P = '/v1/marketdata/perp';
  const EXCHANGE = ['--exchange <venue>', 'Only this venue, lower case (e.g. binance); omit for every venue'];
  const HOURS = ['--hours <n>', '1-168: an hourly series, the last print in each UTC hour; omit for the newest print per venue'];

  addTool(cmd, 'funding <symbol>', {
    path: `${P}/funding`,
    args: ['symbol'],
    desc: 'Funding-rate history of one perp symbol (e.g. BTC), newest first, every venue or one: rate, interval_h, rate_8h, apr, mark_price',
    options: [
      EXCHANGE,
      ['--start <time>', 'From this time, inclusive: ISO-8601 (2026-11-01, 2026-11-01T08:00:00Z) or unix seconds'],
      ['--end <time>', 'Before this time, exclusive; same forms as --start'],
      ['--limit <n>', 'Rows, 1-5000 (default 500)'],
    ],
  });

  addTool(cmd, 'funding-now [symbol]', {
    path: `${P}/funding/current`,
    args: ['symbol'],
    desc: 'Current funding rate of one symbol on each venue; without a symbol, the top 5 cross-venue funding-arbitrage pairs',
  });

  addTool(cmd, 'spreads [symbol]', {
    path: `${P}/spreads`,
    args: ['symbol'],
    desc: 'The 10 widest cross-venue price gaps (>= 0.5%): buy on one venue, sell the dearer perp; a symbol filters those 10',
  });

  addTool(cmd, 'oi <symbol>', {
    path: `${P}/oi`,
    args: ['symbol'],
    desc: 'Open interest of one perp symbol on each venue, USD notional (stale_venues are never summed in)',
    options: [EXCHANGE, HOURS],
  });

  addTool(cmd, 'long-short <symbol>', {
    path: `${P}/long-short`,
    args: ['symbol'],
    desc: 'Long/short split of one perp symbol on each venue; each venue counts something different (basis): compare a venue with itself',
    options: [EXCHANGE, HOURS],
  });

  addTool(cmd, 'liquidations [symbol]', {
    path: `${P}/liquidations`,
    args: ['symbol'],
    desc: 'Forced liquidations on CEX perps, newest first, one row each (side = the liquidated position) or long/short totals per --interval bucket; binance and aster undercount (see coverage)',
    options: [
      ['--exchange <venue>', 'Only this venue: binance, bybit, okx, deribit or aster; omit for every venue'],
      ['--side <s>', 'long | short: only liquidations of this position side'],
      ['--start <time>', 'From this time, inclusive: ISO-8601 or unix seconds'],
      ['--end <time>', 'Before this time, exclusive; same forms as --start'],
      ['--interval <i>', '1m | 5m | 15m | 1h | 4h | 1d: long and short totals per UTC bucket instead of one row each'],
      ['--limit <n>', 'Rows or buckets, 1-5000 (default 500)'],
    ],
  });

  addTool(cmd, 'carry', {
    path: `${P}/carry`,
    desc: 'Carry screener: long the cheaper perp, short the dearer one on another venue; gap plus funding over the horizon as gross_apr and net_apr (fractions), fees_usd, breakeven_h',
    options: [
      ['--costs <c>', 'What net_apr subtracts: none | fees | fees_slippage (default)'],
      ['--fee-bps <bps>', 'Taker fee per fill for every venue, 0-100 (default: each venue\'s own); refused with --costs none'],
      ['--slippage-bps <bps>', 'Slippage per fill, 0-100 (default 2); only with --costs fees_slippage'],
      ['--horizon <hours>', 'Hours the pair is held, 1-720 (default 48); sent as horizon_h'],
      ['--min-spread-pct <p>', 'Smallest price gap between the two legs, percent, 0-25 (default 2)'],
      ['--sort <s>', 'net (default) | gross'],
      ['--limit <n>', 'Rows, 1-500 (default 50)'],
    ],
    names: { horizon: 'horizon_h' },
  });
}
