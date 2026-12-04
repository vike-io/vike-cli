import { getRest } from '../mcp-client.js';
import { emit, emitError, fmtNum, isJsonMode } from '../format.js';
import { addTool } from './tool-command.js';
import { moversRows } from './md.js';

// One subcommand per Hyperliquid MCP tool; each takes `--view` (the first view is the default).
// `hl_perp_top_traders` and `hl_position_match` stay under `perp`, candles under `candles`.
// Flags carry the tool's own parameter names (--opened-within -> opened_within).
const view = (views) => ['--view <v>', `${views.join(' | ')} (default ${views[0]})`];
const SYMBOL = ['--symbol <s>', 'Instrument, e.g. BTC; a HIP-3 market is dex:TICKER (xyz:TSLA)'];
const START = ['--start <t>', 'ISO-8601 UTC lower bound, e.g. 2026-10-01T00:00:00Z'];
const END = ['--end <t>', 'ISO-8601 UTC upper bound'];
const CURSOR = ['--cursor <c>', 'nextCursor from the previous page, verbatim'];
const LIMIT = ['--limit <n>', 'Rows per page'];
const OPENED = ['--opened-within <w>', 'Only positions opened within: 24h | 7d | 30d | all'];
const AXIS = ['--axis <a>', 'Cohort ladder: size | pnl | pnl_abs'];
const COHORT = ['--cohort <c>', 'One cohort label on --axis, e.g. whale or "3x smart" (`hl segments --view cohorts` lists them)'];
const WINDOW = ['--window <w>', '1d | 7d | 30d | all'];
const VAULT_WINDOW = ['--window <w>', '7d | 30d | 90d | 365d | all'];
const ORDER = ['--order <o>', 'desc | asc'];
const SIDE = ['--side <s>', 'buy | sell'];
const WALLET = ['--wallet <a>', 'One wallet (0x + 40 hex)'];

export function registerHl(program) {
  const hl = program
    .command('hl')
    .description('Hyperliquid: cohort positioning, wallets, leaderboards, liquidations, markets, open-interest flow, builders, vaults');

  addTool(hl, 'cohort-metrics <symbol>', {
    tool: 'hl_cohort_metrics',
    args: ['symbol'],
    desc: 'Hourly long/short positioning of one perp split by cohort (are whales / smart money long or short)',
    options: [
      ['--axis <a>', 'size | pnl | pnl_abs | tier | trade_size | pnl_unrealized (default size)'],
      ['--hours <n>', 'Hourly buckets, newest first, max 8760 (default 168; 1-24 for a current read)'],
      START, END, OPENED,
      ['--label-basis <b>', 'current | point_in_time (point_in_time for any backtest)'],
      ['--grading <g>', 'realized | realized-pit | unrealized (pnl axes only)'],
      ['--include <list>', 'Comma list: volume, median_pnl (newest hour only)'],
      CURSOR,
    ],
  });

  addTool(hl, 'segments', {
    tool: 'hl_segments',
    desc: 'Cohort vocabulary, one cohort now, the symbol x cohort board, or one cohort hour by hour',
    options: [
      view(['segments', 'cohorts', 'summary', 'heatmap', 'history']),
      ['--cohort <c>', 'One label (required by summary and history)'],
      ['--axis <a>', 'size | pnl | pnl_abs (history: size or pnl, required)'],
      OPENED, START, END,
      ['--hours <n>', 'history: window length in hours (default 168)'],
      ['--limit <n>', 'history: max hourly rows (default 5000)'],
      ['--include <list>', 'history: leverage'],
    ],
  });

  addTool(hl, 'wallet <address>', {
    tool: 'hl_wallet',
    args: ['address'],
    desc: 'One wallet: equity, open positions, cohort labels, risk metrics and lifetime flow (or closed-trade stats)',
    options: [view(['summary', 'trades_summary']), WINDOW, OPENED],
  });

  addTool(hl, 'wallet-activity <address>', {
    tool: 'hl_wallet_activity',
    args: ['address'],
    desc: 'One wallet\'s fills, funding, ledger (deposits, withdrawals, transfers, vault events) or builder routing',
    options: [
      view(['fills', 'funding', 'ledger', 'builders']),
      SYMBOL, START, END, SIDE,
      ['--event-type <t>', 'ledger: one event type, e.g. deposit, withdraw, vaultDeposit'],
      ['--window <w>', 'builders: 1d | 7d | 30d | all'],
      ['--limit <n>', 'Rows per page (default 100, max 5000; builders 50, max 500)'],
      CURSOR,
    ],
  });

  addTool(hl, 'leaderboard', {
    tool: 'hl_leaderboard',
    desc: 'Traders ranked on any of 20 metrics with the full risk set, or on fills-derived trading PnL',
    options: [
      view(['ranking', 'flow_adjusted']),
      ['--window <w>', '1d | 7d | 30d | all (default 30d)'],
      ['--sort <s>', 'pnl | realized_pnl | roi | volume | trades | win_rate | profit_factor | calmar | max_drawdown | ... (default pnl)'],
      ORDER, COHORT, AXIS,
      ['--min-trades <n>', 'Minimum closed trades (default 3; 0 = no floor)'],
      ['--min-win-rate <f>', 'FRACTION 0-1 (0.6 = 60%), unlike `perp top-traders`'],
      ['--min-volume <usd>', 'Minimum total volume in USD'],
      ['--limit <n>', 'Rows per page (default 25, max 500)'],
      CURSOR,
    ],
  });

  addTool(hl, 'liquidations', {
    tool: 'hl_liquidations',
    desc: 'Liquidation events, the share of open notional near liquidation per symbol, or one symbol\'s liquidation heatmap, now or step by step over time',
    options: [
      view(['fills', 'risk', 'heatmap']),
      ['--symbol <s>', 'One symbol (required by heatmap)'],
      ['--wallet <a>', 'fills: has this wallet been liquidated'],
      ['--start <t>', 'ISO-8601 UTC lower bound; on heatmap it switches to the map over time (Free plan: the last 30 days)'],
      ['--end <t>', 'ISO-8601 UTC upper bound; heatmap history: exclusive, at most 500 steps a call'],
      ['--direction <d>', 'fills: long | short, the side that was closed'],
      ['--min-usd <usd>', 'fills: smallest size_usd'],
      AXIS,
      ['--cohort <c>', 'risk: one label on --axis, e.g. whale; heatmap history: who holds the level, all | whales | smart | others | hlp'],
      ['--min-value-usd <usd>', 'risk: smallest open notional a symbol needs to be ranked'],
      ['--bins <n>', 'heatmap now: price bins, 5-500 (default 50)'],
      ['--at <t>', 'heatmap history: one instant, the last step at or before it (instead of --start/--end)'],
      ['--interval <i>', 'heatmap history: the step, 5m | 15m (the last 30 days) | 1h (default) | 4h (from 2026-01-01)'],
      ['--leverage-band <b>', 'heatmap history: all | up_to_5x | 5_to_10x | 10_to_20x | over_20x'],
      ['--step-pct <p>', 'heatmap history: price bin width in percent, 0.1 | 0.2 | 0.5 (default) | 1.0'],
      ['--limit <n>', 'Rows per page (fills max 5000, risk max 500)'],
      CURSOR,
    ],
    human: heatmapRows,
  });

  // What a BTC move liquidates through shared margin: REST /v1/hyperliquid/liquidations/cross-margin (MCP:
  // hl_liquidations view cross_margin). The table is one row per move; --json keeps each one's coins and top_accounts.
  addTool(hl, 'cross-margin', {
    path: '/v1/hyperliquid/liquidations/cross-margin',
    desc: 'What a BTC move of -40% to +20% liquidates through cross margin: per 1% step the accounts liquidated, the BTC and the other coins they close, their median leverage; hourly from 2026-08-11',
    options: [
      ['--at <t>', 'ISO-8601 UTC instant: the newest hour at or before it (default the newest hour; Free plan: the last 30 days)'],
      ['--move <pct>', 'One BTC move in whole percent, -40 to 20, e.g. -10 (default all 61 steps)'],
    ],
    human: (r) => (r?.scenarios?.length ? r.scenarios.map((s) => { const t = { ...s }; delete t.coins; delete t.top_accounts; return t; }) : r),
  });

  addTool(hl, 'market', {
    tool: 'hl_market',
    desc: 'Open interest per symbol, one symbol\'s hourly series, size breakdown, positions, indices, large fills or funding rates',
    options: [
      view(['open_interest', 'symbol_metrics', 'size_breakdown', 'positions', 'indices', 'large_fills', 'hourly', 'funding_rates']),
      ['--symbol <s>', 'One symbol (required by every view but open_interest, positions, hourly and funding_rates; on funding_rates it switches the board of every perp to that perp\'s hourly history)'],
      ['--symbols <list>', 'hourly: comma-separated perps, at most 64 (close, open interest, funding, premium)'],
      ['--days <n>', 'hourly: days back from --end, 1-400 (default 120)'],
      WALLET, AXIS, COHORT, OPENED, START, END,
      ['--open-only <bool>', 'positions: true (default) = latest open; false needs --start'],
      ['--sort <s>', 'positions: size = biggest positions of one --symbol first; funding_rates (the board): oi (default) | rate | abs_rate'],
      ['--order <o>', 'funding_rates: desc (default: the board largest first, a history newest hour first) | asc'],
      ['--resolution <r>', 'positions history: 5m | 1h'],
      ['--label-basis <b>', 'symbol_metrics: current'],
      ['--hours <n>', 'indices: window in hours; large_fills: look-back, max 24'],
      ['--min-usd <usd>', 'large_fills: smallest fill, at least 50000'],
      ['--min-oi-usd <usd>', 'funding_rates (the board): leave out markets with less open interest in USD (default 500000 on rate | abs_rate, none on oi; 0 = every market)'],
      LIMIT, CURSOR,
    ],
  });

  addTool(hl, 'builders', {
    tool: 'hl_builders',
    desc: 'Builder codes: leaderboard, venue-wide stats, one builder\'s profile, users, fills or series',
    options: [
      view(['leaderboard', 'stats', 'profile', 'users', 'fills', 'series']),
      ['--builder <a>', 'Builder address (required by profile, users, fills, series)'],
      ['--window <w>', '1d | 7d | 30d | all (default 30d)'],
      ['--sort <s>', 'leaderboard: fee | volume | users | fills; users: volume | fees | pnl'],
      ORDER, SYMBOL, SIDE, START, END,
      ['--bucket <b>', 'series: 1h | 1d'],
      ['--breakdown-limit <n>', 'profile: rows per breakdown, max 1000'],
      LIMIT, CURSOR,
    ],
  });

  addTool(hl, 'vaults', {
    tool: 'hl_vaults',
    desc: 'Every vault with TVL, APR, PnL and flows, platform vault stats, or deposits and withdrawals across vaults',
    options: [
      view(['list', 'stats', 'flows']),
      VAULT_WINDOW,
      ['--sort <s>', 'list: tvl | apr | pnl | return | net_flow | volume | age | leverage | top5_share'],
      ORDER,
      ['--status <s>', 'list: open | closed | all'],
      ['--deposits <d>', 'list: any | open | closed'],
      ['--min-tvl <usd>', 'list: minimum TVL in USD'],
      ['--q <text>', 'list: part of a vault name, or an address prefix'],
      ['--min-usd <usd>', 'flows: smallest flow in USD (default 10000)'],
      ['--type <t>', 'flows: all | deposit | withdraw | distribution | commission'],
      ['--smart-only <bool>', 'flows: only top-1000 all-time PnL depositors'],
      LIMIT, CURSOR,
    ],
  });

  addTool(hl, 'vault <vault>', {
    tool: 'hl_vault',
    args: ['vault'],
    desc: 'One vault: profile, depositors, its own flows, or an equity / PnL series',
    options: [
      view(['profile', 'depositors', 'flows', 'series']),
      ['--sort <s>', 'depositors: share | pnl | all_time_pnl | entered'],
      ORDER,
      ['--smart-only <bool>', 'depositors: only top-1000 all-time PnL wallets'],
      ['--min-equity-usd <usd>', 'depositors: smallest equity, at least 1'],
      VAULT_WINDOW,
      ['--type <t>', 'flows: all | deposit | withdraw | distribution | commission'],
      ['--bucket <b>', 'series: 1h | 1d'],
      START, END, LIMIT, CURSOR,
    ],
  });

  // The cross-wallet feeds (twaps, ledger, leverage-changes): `--order asc` follows a feed; resend the same
  // filters with each nextCursor and stop on an empty page.
  const FEED_ORDER = ['--order <o>', 'desc (default) | asc (to follow the feed)'];
  const FEED_WINDOW = ['--start <t>', 'ISO-8601 UTC lower bound (default: 24 hours before --end, unless --wallet)'];

  addTool(hl, 'orders', {
    tool: 'hl_orders',
    desc: 'Standing orders: resting at one instant (with the owner\'s cohorts), one wallet\'s orders over a window, one symbol\'s order clusters, order book, squeeze map or book by cohort; walls (large orders) and what became of them',
    options: [
      view(['open', 'wallet', 'clusters', 'book', 'squeeze', 'book_cohorts', 'walls', 'order_stats']),
      ['--symbol <s>', 'open, walls: symbol and/or --wallet required; clusters, book, squeeze, book_cohorts: required. With --market spot a pair, e.g. HYPE/USDC'],
      ['--market <m>', 'open, clusters, book, book_cohorts, walls, order_stats: perp (default) | spot'],
      ['--wallet <a>', 'open: one wallet\'s resting orders; walls: one wallet\'s walls'],
      ['--address <a>', 'wallet, order_stats: the wallet (required)'],
      ['--at <t>', 'open, clusters, book, squeeze: ISO-8601 UTC instant (default the newest snapshot)'],
      ['--oid <n>', 'open: one order id'],
      ['--order-type <t>', 'open: Limit | Stop Market | Stop Limit | Take Profit Market | Take Profit Limit | Trailing Stop Market'],
      ['--created-from <t>', 'open: placed at or after (ISO-8601 UTC)'],
      ['--created-to <t>', 'open: placed at or before (ISO-8601 UTC)'],
      ['--from <t>', 'wallet, order_stats: window start (default 7 days before --to); walls, book_cohorts: default 24 hours before --to'],
      ['--to <t>', 'wallet, walls, order_stats: window end (default the newest snapshot; book_cohorts: now); at most 30 days after --from (wallet), 7 days (the others)'],
      ['--status <s>', 'wallet: open | filled | partially_filled | canceled_or_expired'],
      ['--min-usd <usd>', 'walls, order_stats: smallest wall in USD, at least 100000 (default walls 1000000, order_stats 100000)'],
      ['--kind <k>', 'walls: both (default) | resting | trigger'],
      ['--outcome <o>', 'walls: filled | partially_filled | pulled | open | unknown (default all)'],
      ['--touch-bps <n>', 'walls: near_touch when the other side of the book was this close, in basis points (default 10, max 500)'],
      ['--step-bps <n>', 'clusters, squeeze: bucket width in basis points (default 10; squeeze 25)'],
      ['--range-pct <n>', 'clusters, squeeze: half-width around the mid in percent (default 10; squeeze 8)'],
      ['--cohort-axis <a>', 'open, clusters, squeeze: size | pnl | pnl_abs (default size); book_cohorts: size | pnl, the ladder the book is split by'],
      ['--cohort <c>', 'open, clusters: one cohort label; squeeze: that cohort\'s stops and liquidations (with --at, the labels of the hour before that snapshot)'],
      ['--band-bps <n>', 'book_cohorts: orders within 50 | 200 (default) | 1000 basis points of the mid'],
      ['--interval <i>', 'book_cohorts: one point per 5m | 1h (default) | 1d'],
      ['--side <s>', 'book: both (default) | bid | ask'],
      ['--levels <n>', 'book: price levels per side, best first (default 100, max 1000)'],
      LIMIT, CURSOR,
    ],
  });

  addTool(hl, 'twaps', {
    tool: 'hl_twaps',
    desc: 'TWAP status lines across wallets, or one wallet\'s or one TWAP\'s',
    options: [
      WALLET,
      ['--twap-id <n>', 'One TWAP: every status line of it'],
      SYMBOL,
      ['--status <s>', 'activated | waitingForTrigger | finished | terminated | stopped | error'],
      FEED_WINDOW, END, FEED_ORDER, LIMIT, CURSOR,
    ],
  });

  addTool(hl, 'ledger', {
    tool: 'hl_ledger',
    desc: 'Deposits, withdrawals, transfers and vault events across wallets',
    options: [
      WALLET,
      ['--event-type <t>', 'One event type, e.g. deposit, withdraw, send, vaultDeposit'],
      ['--min-usd <usd>', 'Smallest absolute amount_usd'],
      FEED_WINDOW, END, FEED_ORDER, LIMIT, CURSOR,
    ],
  });

  addTool(hl, 'leverage-changes', {
    tool: 'hl_leverage_changes',
    desc: 'Positions whose leverage or margin mode changed between two snapshots',
    options: [
      WALLET, SYMBOL,
      ['--change <c>', 'up | down | mode'],
      ['--min-leverage <x>', 'Smallest new leverage'],
      ['--min-usd <usd>', 'Smallest position size after the change, in USD (default 10000 across wallets, none with --wallet; 0 = every change)'],
      FEED_WINDOW, END, FEED_ORDER, LIMIT, CURSOR,
    ],
  });

  addTool(hl, 'wallet-trades <address>', {
    tool: 'hl_wallet_trades',
    args: ['address'],
    desc: 'One wallet\'s closed round-trip trades, newest close first',
    options: [SYMBOL, START, END, LIMIT, CURSOR],
  });

  addTool(hl, 'stats', {
    tool: 'hl_stats',
    desc: 'Hourly venue-wide perp equity, open interest and positions, or hourly perp volume',
    options: [
      view(['ecosystem', 'volume']),
      ['--symbol <s>', 'volume: one symbol (omit for the whole venue)'],
      START, END, LIMIT, CURSOR,
    ],
  });

  // HIP-3 (builder-DEX perps): REST /v1/hyperliquid/hip-3, not an MCP tool. The table leaves out each row's
  // `cohorts` ladder; --json keeps it.
  const HIP3 = '/v1/hyperliquid/hip-3';
  const hip3Rows = (r) => (r?.items?.length ? r.items.map((row) => { const t = { ...row }; delete t.cohorts; return t; }) : r);

  addTool(hl, 'hip3', {
    path: HIP3,
    desc: 'The HIP-3 board: every builder-DEX market (xyz:NVDA, xyz:CL, para:10Y) with funding, open interest, mark vs oracle basis and whale_bias, from its newest 5-minute reading',
    options: [
      ['--category <list>', 'Comma list of stock, etf, index, commodity, forex, rates, preipo, crypto (default every market)'],
      ['--sort <s>', 'oi (default) | rate | basis | abs_basis'],
      ['--order <o>', 'desc (default) | asc'],
      ['--limit <n>', 'Markets, max 1000 (default 500: the whole board)'],
      ['--min-oi-usd <usd>', 'Leave out markets with less open interest in USD (default 500000 on rate | basis | abs_basis, none on oi; 0 = every market)'],
    ],
    human: hip3Rows,
  });

  const SERIES_START = ['--start <time>', 'From this time, inclusive: ISO-8601 (2026-11-01, 2026-11-01T08:00:00Z) or unix seconds, floored to the interval (default: 7 days before --end)'];
  const SERIES_END = ['--end <time>', 'Before this time, exclusive; same forms (default: the end of the bucket in progress)'];

  addPaged(hl, 'hip3-history <market>', {
    to: (market) => [`${HIP3}/history`, { market }],
    desc: 'One HIP-3 market (dex:NAME, the dex lower case: xyz:NVDA) per 5m/1h/4h/1d bucket, oldest first, from 2026-04-02: mark_px, oracle_px, oracle_changed_at, basis, premium, funding, open interest, whale_bias, cohorts',
    options: [
      SERIES_START, SERIES_END,
      ['--interval <i>', '5m | 1h (default) | 4h | 1d; 4h and 1d start at 00:00 UTC; 5m on the Free plan: the last 30 days; at most 10,000 buckets a window'],
      ['--limit <n>', 'Buckets per page, 1-1000 (default 50; with --all 1000)'],
      ['--cursor <c>', 'nextCursor from the previous page, verbatim, with the same market, interval, start and end'],
    ],
    human: hip3Rows,
  });

  // What moved a perp's open interest per bucket: REST /v1/hyperliquid/symbols/{symbol}/oi-flow (MCP: hl_market view
  // oi_flow). The table shows the USD columns; --json keeps the units, the volume and the fill counts.
  addPaged(hl, 'oi-flow <symbol>', {
    to: (symbol) => [`/v1/hyperliquid/symbols/${encodeURIComponent(symbol)}/oi-flow`, {}],
    desc: 'What moved one perp\'s open interest per 1h/4h/1d bucket, oldest first, from 2026-09-30: new longs, new shorts, closes and liquidations from the fills, net_change, beside Hyperliquid\'s own open_interest and venue_change',
    options: [
      ['--start <time>', 'From this time, inclusive: ISO-8601 or unix seconds, floored to the interval (default: 7 days before --end); on the Free plan more than 30 days back is a 403'],
      SERIES_END,
      ['--interval <i>', '1h (default) | 4h | 1d; 4h and 1d start at 00:00 UTC'],
      ['--limit <n>', 'Buckets per page, 1-1000 (default 168; with --all 1000)'],
      ['--cursor <c>', 'nextCursor from the previous page, verbatim, with the same symbol, interval, start and end'],
    ],
    human: (r) => (r?.items?.length ? r.items.map((i) => Object.fromEntries(OI_FLOW_COLS.map((c) => [c, i[c]]))) : r),
  });

  // REST /v1/hyperliquid/oi-movers (MCP: hl_market view oi_movers); the table is rising then falling.
  addTool(hl, 'oi-movers', {
    path: '/v1/hyperliquid/oi-movers',
    desc: 'The Hyperliquid perps (HIP-3 included) whose open interest rose and fell most over 1h, 4h or 24h: change, change_usd, change_pct (a fraction), funding_rate, volume_24h_usd, oi_to_volume',
    options: [
      ['--window <w>', '1h (default) | 4h | 24h'],
      ['--min-oi-usd <usd>', 'Leave out markets with less open interest in USD (default 10000000; 0 = every market)'],
      ['--limit <n>', 'Markets per side, 1-500 (default 20)'],
    ],
    human: moversRows,
  });

  // REST /v1/hyperliquid/revisions (MCP: hl_stats view revisions).
  addPaged(hl, 'revisions <date>', {
    to: (date) => ['/v1/hyperliquid/revisions', { date }],
    desc: 'Published values that changed afterwards, one row per change, first seen on one UTC day (YYYY-MM-DD): series, key, field, old_value, new_value, first_seen_at; from December 2026, Free plan the last 30 days',
    options: [
      ['--series <s>', 'leaderboard | labels | bias_realized | bias_unrealized | realized_pnl | known_repair (default every series)'],
      ['--key <k>', 'Only the keys starting with this: a wallet 0x..., an hour 2026-12-03T14:00:00Z or a dataset (liquidations)'],
      ['--limit <n>', 'Rows per page, 1-10000 (default 1000; with --all 10000)'],
      ['--cursor <c>', 'nextCursor from the previous page, verbatim, with the same date, series and key'],
    ],
    maxLimit: '10000',
    human: (r) => (r?.items?.length ? r.items : r),
  });

  // Copy-trading simulator: REST /v1/hyperliquid/wallets/{address}/copy-sim (the MCP tool is hl_wallet --view
  // copy_sim). The table is leader vs copier, then capture_ratio and the caveats; --json is the whole answer
  // (per_symbol, the hourly equity series, caveats.method).
  hl.command('copy-sim <address>')
    .description('Would copying this wallet have made money? A minute-by-minute replay of its perps (HIP-3 included) against a copier with fees, slippage, funding, a polling delay and liquidation: leader vs copier PnL, return, drawdown, capture_ratio')
    .option('--start <t>', 'ISO-8601 UTC (default: 30 days before --end; not before 2026-01-01)')
    .option('--end <t>', 'ISO-8601 UTC, exclusive (default and latest: the start of the current hour)')
    .option('--symbols <list>', 'Comma list of perps to copy, e.g. BTC,ETH,xyz:TSLA (default every perp it traded or held)')
    .option('--capital <usd>', 'The copier\'s starting account in USD, 1 to 1e9 (default 10000)')
    .option('--ratio <r>', 'Copier size / leader size (default: capital / the leader\'s account value at start)')
    .option('--delay <d>', 'How often the copier checks the leader: 1m | 5m (default) | 15m | 1h | 4h')
    .option('--slippage-bps <n>', 'Paid on every copier order, 0-1000 (default 3)')
    .option('--fee-bps <n>', 'Taker fee on every copier order, 0-100 (default 4.5)')
    .option('--leverage <x>', 'Cap on the copier\'s account leverage, 1-100: cuts orders, never liquidates earlier (default none)')
    .option('--json', 'Emit JSON')
    .action(async (address, opts) => {
      const { slippageBps, feeBps, ...query } = opts;
      delete query.json;
      try {
        const r = await getRest(`/v1/hyperliquid/wallets/${encodeURIComponent(address)}/copy-sim`,
          { ...query, slippage_bps: slippageBps, fee_bps: feeBps });   // getRest drops an unset (undefined) flag
        if (isJsonMode(opts)) return emit(r, opts);
        const l = r.leader ?? {}, c = r.copier ?? {};
        console.log(`${r.wallet}  ${r.start} -> ${r.end}  delay ${r.delay}  ratio ${fmtNum(r.ratio)} (${r.ratio_source})`);
        emit([
          ['start_equity', l.equity_start, c.capital],
          ['pnl', l.pnl, c.pnl],
          ['return_pct', l.return_pct, c.return_pct],
          ['max_drawdown_pct', null, c.max_drawdown_pct],
          ['trades', l.trades, c.trades],
          ['fees', l.fees, c.fees],
          ['funding', l.funding, c.funding],
          ['slippage', null, c.slippage],
          ['liquidated_at', null, c.liquidated_at ?? 'never'],
        ].map(([metric, leader, copier]) => ({ metric, leader, copier })), opts);
        console.log(`capture_ratio: ${r.capture_ratio == null ? '-' : fmtNum(r.capture_ratio)}  (copier PnL / (ratio x leader PnL); 1 = kept all of it)`);
        // Only the caveats that say something: a zero count or an empty list is left out; the method text is in --json.
        const { method, ...caveats } = r.caveats ?? {};
        console.log('caveats:');
        for (const [k, v] of Object.entries(caveats)) {
          if (v == null || v === 0 || (Array.isArray(v) && !v.length)) continue;
          console.log(`  ${k}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'number' ? fmtNum(v) : v}`);
        }
        if (method?.length) console.log('  method: --json shows caveats.method');
      } catch (err) { emitError(err, opts); }
    });

  addTool(hl, 'hype-holders', {
    tool: 'hl_hype_holders',
    desc: 'HYPE holders ranked by spot balance plus staked',
    options: [['--order <o>', 'desc (default) | asc'], LIMIT, CURSOR],
  });

  addTool(hl, 'archive', {
    tool: 'hl_archive',
    desc: 'Index of the Hyperliquid Parquet archive (fills, positions, positions_hourly, cohorts_hourly, wallets_hourly, oi_flow_hourly, liq_levels_hourly, revisions), or a 1-day download link for one file (--view url)',
    options: [
      view(['datasets', 'url']),
      ['--dataset <d>', 'url: fills | positions | positions_hourly | cohorts_hourly | wallets_hourly | oi_flow_hourly | liq_levels_hourly | revisions'],
      ['--date <d>', 'url: the UTC day, YYYY-MM-DD, or latest (positions only)'],
    ],
  });
}

// A cursor-paged REST route as one command: `to(arg)` gives the path and the query the positional argument fills, the
// flags join the query (--step-pct -> step_pct), and --all follows nextCursor to the last page (or a page that hands
// back the cursor it was sent) at `maxLimit` rows a page, the fewest billed requests.
function addPaged(group, spec, { to, desc, options, human, maxLimit = '1000' }) {
  const cmd = group.command(spec).description(desc);
  for (const [flags, text] of options) cmd.option(flags, text);
  cmd.option('--all', 'Follow nextCursor to the last page and print every row; each page is one billed request')
    .option('--json', 'Emit JSON')
    .action(async (arg, opts) => {
      const [path, query] = to(arg);
      for (const [k, v] of Object.entries(opts)) {
        if (k !== 'all' && k !== 'json') query[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = v;
      }
      if (opts.all) query.limit ??= maxLimit;
      try {
        let page = await getRest(path, query);
        const items = [...(page.items ?? [])];
        while (opts.all && page.nextCursor && page.nextCursor !== query.cursor) {
          query.cursor = page.nextCursor;
          page = await getRest(path, query);
          items.push(...(page.items ?? []));
        }
        const out = opts.all ? { ...page, items, nextCursor: null } : page;
        emit(isJsonMode(opts) ? out : human(out), opts);
      } catch (err) { emitError(err, opts); }
    });
}

const OI_FLOW_COLS = ['ts', 'new_longs_usd', 'new_shorts_usd', 'long_closes_usd', 'short_closes_usd',
  'long_liquidations_usd', 'short_liquidations_usd', 'net_change_usd', 'venue_change_usd', 'open_interest_usd'];

// Table view of `hl liquidations`: the heatmap over time (`levels`, each step's `bins`) as one row per step and
// non-empty bin; every other answer as served.
export function heatmapRows(r) {
  if (!r?.levels?.length) return r;
  return r.levels.flatMap((l) => (l.bins ?? []).filter((b) => b.long_usd || b.short_usd)
    .map((b) => ({ ts: l.ts, mark_price: l.mark_price, ...b })));
}
