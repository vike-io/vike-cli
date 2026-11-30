import { addTool } from './tool-command.js';

// Each subcommand is one GET of the REST namespace /v1/marketdata (not an MCP tool): the flags are
// its query parameters, and --json prints the route's body as served.
export function registerMarketdata(program) {
  const cmd = program
    .command('marketdata')
    .alias('md')
    .description('CEX perp market data from the REST API /v1/marketdata: funding history and now, spreads, open interest, long/short, funding carry');

  const P = '/v1/marketdata/perp';
  const EXCHANGE = ['--exchange <venue>', 'Only this venue, lower case (e.g. binance); omit for every venue'];
  const LIMIT = ['--limit <n>', 'Rows to return'];

  addTool(cmd, 'funding <symbol>', {
    path: `${P}/funding`,
    args: ['symbol'],
    desc: 'Funding-rate history of one perp symbol (e.g. BTC) on every venue, or one with --exchange',
    options: [
      EXCHANGE,
      ['--start <time>', 'From this time, UTC (e.g. 2026-11-01 or 2026-11-01T08:00:00)'],
      ['--end <time>', 'Up to this time, UTC'],
      LIMIT,
    ],
  });

  addTool(cmd, 'funding-now [symbol]', {
    path: `${P}/funding/current`,
    args: ['symbol'],
    desc: 'Current funding rate of one symbol on each venue; without a symbol, the cross-venue funding-arbitrage ranking',
  });

  addTool(cmd, 'spreads', {
    path: `${P}/spreads`,
    desc: 'Current cross-venue perp price spreads (perp vs perp, buy on one venue, sell on another)',
  });

  addTool(cmd, 'oi <symbol>', {
    path: `${P}/oi`,
    args: ['symbol'],
    desc: 'Open interest of one perp symbol on each venue',
  });

  addTool(cmd, 'long-short <symbol>', {
    path: `${P}/long-short`,
    args: ['symbol'],
    desc: 'Long/short positioning of one perp symbol on each venue (venues count different things: compare a venue with itself)',
  });

  addTool(cmd, 'carry', {
    path: `${P}/carry`,
    desc: 'Funding carry trades (long the low-funding venue, short the high one) with gross_apr, net_apr after costs, fees_usd and break-even hours',
    options: [
      ['--costs <c>', 'none | fees | fees_slippage: what net_apr subtracts'],
      ['--fee-bps <bps>', 'Fee per fill, basis points'],
      ['--slippage-bps <bps>', 'Slippage per fill, basis points'],
      ['--horizon <hours>', 'Holding period in hours that net_apr spreads the costs over (sent as horizon_h)'],
      ['--min-spread-pct <p>', 'Minimum funding spread, percent'],
      ['--sort <s>', 'net | gross'],
      LIMIT,
    ],
    names: { horizon: 'horizon_h' },
  });
}
