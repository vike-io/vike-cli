# Changelog

## 0.36.0

### Minor Changes

- 53fd114: `vike-data install --generic` writes `vike-generic.md`: instructions to paste into ChatGPT, Gemini or any other
  assistant, with how to connect the MCP server and which tool answers which question. The README shows the one-command
  install without a global CLI (`npx @vike-io/cli install --cursor`).
  
  `vike-data mcp add --cursor|--vscode|--claude-code|--gemini|--codex` writes the Vike MCP server into that client's settings
  with the CLI's credential (a saved key or a free anonymous token; after a browser login none, the client signs in itself).
  
  `vike-data completion bash|zsh|powershell` prints a Tab-completion script built from the command tree. The repository is
  also a Gemini CLI extension (`gemini extensions install https://github.com/vike-io/vike-data-cli`): the MCP server and
  `vike-generic.md` as its context; its `gemini-extension.json` version follows the package version like `plugin.json`.

### Patch Changes

- 53fd114: `vike-data stream hl --channel hl.book` works end to end: `--filter coin=BTC,ETH` makes one subscription per coin (the
  server takes one coin each), a reconnect subscribes again without a cursor so a fresh snapshot follows (it used to send
  the last cursor, which the server refuses, and exit), and `snapshot_unavailable` asks again after 1, 2, 4, 8, then
  every 15 s. The vike-stream, vike-hl-order-book and vike skills and the README now name the live order book.

## 0.35.0

### Minor Changes

- 37e697f: Commands for the routes of 2026-12-04. `hl oi-flow <symbol>` (`GET /v1/hyperliquid/symbols/{symbol}/oi-flow`): what moved a perp's open interest per `--interval 1h|4h|1d` bucket from 2026-09-30, new longs, new shorts, closes and liquidations beside Hyperliquid's own figure, paged with `--cursor` or `--all`. `hl oi-movers` (`/v1/hyperliquid/oi-movers`): the perps whose open interest rose and fell most over `--window 1h|4h|24h`. `hl cross-margin` (`/v1/hyperliquid/liquidations/cross-margin`): what a BTC move of -40% to +20% liquidates through cross margin, `--move`, `--at`. `hl revisions <date>` (`/v1/hyperliquid/revisions`): published values that changed afterwards, `--series`, `--key`, `--all`. `hl liquidations --view heatmap` takes the map over time: `--start`/`--end` or `--at`, `--interval 5m|15m|1h|4h`, `--cohort all|whales|smart|others|hlp`, `--leverage-band`, `--step-pct` (and `--min-usd` on `fills`). `hl hip3-history --interval 5m`, with `oracle_changed_at`. `hl archive --dataset` lists `oi_flow_hourly`, `liq_levels_hourly`, `revisions`. `md options-skew [currency]` and `md options-dvol [currency]` (`/v1/marketdata/options/skew`, `/options/dvol`): Deribit ATM vol, 25-delta risk reversal and butterfly at 7/30/90 days, and the DVOL index. `md oi-movers` (`/v1/marketdata/perp/oi/movers`): the coins whose open interest across venues rose and fell most. A Free account's refusal of older history (a 403) prints the server's message and exits 1. New skills `vike-hl-oi-flow`, `vike-hl-revisions`, `vike-options-vol` (89 skills); `vike-hl-liquidation-radar`, `vike-perp-open-interest`, `vike-options-flow`, `vike-hl-hip3`, `vike-hl-archive` and the umbrella `vike` skill cover the new commands; new eval questions.

### Patch Changes

- 8acf91b: Skills keep secrets out of the agent's context: an API key is saved by the user (`vike-data init` or `VIKE_API_KEY`), never typed by the agent, and an archive download link goes to `link.json` and from there to curl, never into the conversation (`vike`, `vike-core`, `vike-pm-l2-archive`, `vike-hl-archive`, `vike-hl-cohort-screener`, `vike-hl-cohort-trend`).

## 0.34.1

### Patch Changes

- Releases are published by npm trusted publishing from GitHub Actions: no long-lived npm token, and every version carries a provenance attestation linking it to the commit and workflow that built it. No change to commands or skills.

## 0.34.0

### Minor Changes

- d912440: `--min-oi-usd` on `hl market --view funding_rates` and `hl hip3`, `--min-usd` on `hl leverage-changes`: the server's new size floors (since 2026-12-02 a `rate` / `abs_rate` / `basis` / `abs_basis` ranking leaves out markets under $500,000 of open interest, and the market-wide leverage feed positions under $10,000, one wallet's none; `0` lifts either). The skills `vike-hl-market-stats`, `vike-hl-hip3` and `vike-hl-leverage-shifts` describe the floors instead of telling the reader to filter thin markets by hand.

## 0.33.0

### Minor Changes

- 68278c2: 33 new skills, one for every data direction no skill reached (86 skills). Hyperliquid: `vike-hl-hip3`, `vike-hl-order-book`, `vike-hl-twaps`, `vike-hl-money-flows`, `vike-hl-leverage-shifts`, `vike-hl-vaults`, `vike-hl-whale-trades`, `vike-hl-hype-holders`, `vike-hl-market-stats`, `vike-hl-archive`. Hyperliquid cohorts: `vike-hl-cohort-trend`, `vike-hl-smart-money-index`, `vike-hl-cohort-explorer`, `vike-hl-cohort-screener`. Polymarket and Predict.fun: `vike-polymarket-leaderboard`, `vike-polymarket-find-market`, `vike-polymarket-order-book`, `vike-polymarket-tape`, `vike-polymarket-resolutions`, `vike-polymarket-updown`, `vike-predictfun-flows`. CEX derivatives: `vike-perp-liquidations`, `vike-futures-basis`, `vike-options-flow`, `vike-perp-spread-history`, `vike-perp-open-interest`. On-chain and account: `vike-transaction-lookup`, `vike-wallet-check`, `vike-wallet-first-funder`, `vike-wallet-exchange-usage`, `vike-wallet-positions`, `vike-search`, `vike-account-usage`. The umbrella `vike` skill routes to each of them, `skills.sh.json` adds the groups CEX derivatives and Hyperliquid cohorts, and each new skill has two eval questions. Corrected text: an archive link lasts 1 day, not 7 (`hl archive` help, `vike`); the size ladder has 12 rungs (`vike-hl-cohort-positioning`); open interest covers 9 venues and long/short every perp whose open interest is collected (`vike-perp-overview`, `vike-perp-crowding`, `vike`); `perp spreads --symbol X` and `md spreads X` return X's gap whatever its size (their help, `vike-perp-overview`, `vike`); futures basis covers Binance COIN-M (`vike-perp-carry`); `vike-data search` finds Predict.fun markets (`vike-predictfun-markets`); the hourly and daily up/down slugs changed on 2026-11-18 (`vike-pm-l2-archive`, `vike`).

## 0.32.0

### Minor Changes

- 5948eff: `hl copy-sim <address>` (`GET /v1/hyperliquid/wallets/{address}/copy-sim`, the MCP tool `hl_wallet` view `copy_sim`): would copying this Hyperliquid wallet have made money? A minute-by-minute replay of its perps (HIP-3 included, from 2026-01-01) against a copier with `--capital`, `--ratio`, `--delay 1m|5m|15m|1h|4h`, `--slippage-bps`, `--fee-bps` and an optional `--leverage` cap, over `--start`/`--end` (default the last 30 days) and `--symbols`. The table is leader vs copier PnL, return, max drawdown, trades, fees, funding, slippage and liquidation, then `capture_ratio` and the caveats that are not zero; `--json` is the whole answer. New skill `vike-hl-copy-sim` (53 skills); `vike-hl-top-traders` and `vike-hl-trader-profile` point to it; the umbrella `vike` skill routes to it; a new eval question.

## 0.31.0

### Minor Changes

- 392e020: The Claude Code plugin's MCP server works without signing in.
  
  - **`headersHelper` on the `vike` MCP server** (`.claude-plugin/plugin.json`): before it connects, Claude Code runs `scripts/mcp-headers.cmd`, which sends the key or the free anonymous token from `~/.vike/config.json` as `X-API-KEY`. With no config file it gets a free anonymous token (`POST /v1/anon`, source `claude-code-plugin`) and saves it in a new `~/.vike/config.json`, which the CLI then shares (50 requests a day). A config holding the CLI's browser sign-in, or any failure, sends no header, and Claude Code's own sign-in (400 a day) works as before. An existing config file is never written.
  - **One helper for every OS, no Node needed.** The file is a batch file and an sh script at once: Claude Code runs helpers through `cmd.exe` on Windows (it hands over to `scripts/mcp-headers.ps1`, Windows PowerShell 5.1) and through `sh` with `curl` on macOS and Linux.

### Patch Changes

- 392e020: A tool the free anonymous token may not call is refused the new way: the MCP server answers with a tool result (`isError`, the refusal in `structuredContent`, `error: "anon_scope"`) instead of HTTP 403. The CLI still prints the server's message and exits with code 3; the older shapes (HTTP 403, a JSON-RPC error's `data`) still work.

## 0.30.0

### Minor Changes

- 8a31c64: `hl hip3` (the HIP-3 board, `GET /v1/hyperliquid/hip-3`: every builder-DEX market such as `xyz:NVDA` with funding, open interest, mark vs oracle basis and whale bias; `--category`, `--sort oi|rate|basis|abs_basis`, `--order`, `--limit`) and `hl hip3-history <market>` (`GET /v1/hyperliquid/hip-3/history`: one market per `--interval 1h|4h|1d` bucket, oldest first, from 2026-04-02; `--start`, `--end`, `--limit` 1-1000, `--cursor`, and `--all`, which follows `nextCursor` to the last page with 1000-bucket pages, each page one billed request). `alerts create` and `alerts edit` take `--max-triggers-day <n>` (1-10,000): at most n e-mails and webhooks of the alert per UTC day, the feed keeps every event; on `edit`, `''` or `0` removes it. `md funding` and `md funding-now` show `venue_symbol`, the venue's own name for the perp, after `exchange` in the table (`md funding NVDA` also returns Hyperliquid `xyz:NVDA`, `io:NVDA` and BingX `NCSKNVDA2USD`; `md funding xyz:NVDA` is that one market). The `vike-alerts-webhook` skill's body example carries `schema`, `recorded_at` and `event`. Evals: the open-interest and long/short questions expect `md oi` / `md long-short`; new questions for `--max-triggers-day`, `hl hip3-history` and a stock perp's funding.

## 0.29.0

### Minor Changes

- 95e69c9: Install like a Claude Code plugin, and use the skills with no Node.
  
  - **Claude Code plugin marketplace.** `.claude-plugin/marketplace.json` and `.claude-plugin/plugin.json` make the repo a marketplace (`vike-io`) with one plugin (`vike`): every skill under `skills/` plus the Vike MCP server at `https://data.vike.io/mcp` (Claude Code runs the sign-in itself). Install with `/plugin marketplace add vike-io/vike-data-cli`, then `/plugin install vike@vike-io`. `npx skills add vike-io/vike-data-cli` finds the same skills as before.
  - **Three ways to call Vike.** The `vike` and `vike-core` skills now say which to use, in order: the Vike MCP tools when the agent has them, else the `vike-data` CLI, else `curl` (macOS, Linux, Windows 10+): a free anonymous token from `POST /v1/anon`, saved as `anon_token` in `~/.vike/config.json` so the CLI reuses it, then REST with `X-API-KEY`, with three examples and the 50-a-day limit. `vike-core` now requires `vike-data` or `curl` (OpenClaw `anyBins`) instead of `vike-data` alone.
  - **README.** A new top: what it is, the free limits, a demo and the three install commands.

## 0.28.0

### Minor Changes

- 8744ea2: `md oi` and `md long-short` read history: `--start` / `--end` (ISO-8601 like `2026-11-01` or `2026-11-01T08:00:00Z`, or unix seconds) for a window in the past, and `--interval 1h|4h|1d` (the last print per bucket; 4h and 1d start at 00:00 UTC). `--hours` now goes up to 8760 (a year). `--hours` with `--start`/`--end`, or `--interval` without a window, is a 400 from the API. History from 2026-04-10, at most 10,000 buckets a venue per request; the answer carries the window's `start` and `end`.

## 0.27.0

### Minor Changes

- 7f00163: Works with no account: with no API key and no sign-in, the first command that calls the API gets a free anonymous token (`POST /v1/anon`, 50 requests a day, reset at 00:00 UTC), saves it to `~/.vike/config.json` and says so once on stderr.
  
  - **Credential order:** `VIKE_API_KEY` > saved key > browser sign-in > anonymous token. `VIKE_NO_ANON=1` turns the anonymous token off; `VIKE_ANON_SOURCE=<name>` (`[a-z0-9-]{1,40}`) tags the tokens a skill pack creates.
  - **A saved anonymous token the server no longer knows** (401) is dropped and replaced once (under the lock), and the request sent once more.
  - **Limits in the docs:** no account 50 requests a day, free account 400 a day, paid plans at https://vike.io/pricing (the old 20,000 an hour is gone).
  - **Warnings and limits:** the server's warning (`X-Vike-Notice`, or the extra MCP text item) goes to stderr once per command and never into the data. An anonymous limit or refused tool prints the server's message on stderr and exits with code **3**; it is never retried.
  - **`login`** (browser or `--api-key`) replaces the anonymous token and claims it for the account (`POST /v1/anon/claim`, best effort: `anon_claimed` in the output). `logout` removes it; `whoami` shows `auth: "anonymous"` and `remaining_today`; `doctor` names the credential type.
  - The `vike-core` skill no longer requires `VIKE_API_KEY`.
- 4ef9444: `vike-data login` with no flags signs in with the browser: it opens vike.io, you sign in (Google, GitHub, X or email) and click Allow, and the CLI saves the sign-in to `~/.vike/config.json` and refreshes it by itself.
  
  - **API keys still work:** `vike-data login --api-key vk_...` and `VIKE_API_KEY` are unchanged; `VIKE_API_KEY` wins over everything. The config holds one credential at a time: saving a key removes a browser sign-in, and the other way round.
  - **`--no-browser`** prints the sign-in URL instead of opening a browser, with the `ssh -L <port>:127.0.0.1:<port>` line for its port; **`--port <n>`** picks that port. The browser returns to `http://127.0.0.1:<port>` on the machine running the CLI, so on a server with no browser use `--api-key`, or `--no-browser --port <n>` over an SSH tunnel.
  - **`logout`** reports `revoked: true|false`; a `VIKE_API_KEY` in the environment is named on `login` and `logout`, since it still wins.
  - **Requests** send the sign-in as `Authorization: Bearer` (MCP, `/v1` REST and `stream`), refreshed a minute before it expires; a 401 refreshes it once and retries once. Parallel `vike-data` processes refresh one at a time.
  - **`whoami`** shows `auth` (`oauth` or `api_key`), the source, the masked token and its expiry. **`logout`** revokes the browser sign-in on vike.io and removes it. **`doctor`** reports the credential in use.

## 0.26.1

### Patch Changes

- `md options-flow`: the help text and the vike skill say the history starts 2024-12-03 for BTC, ETH and SOL (the server's coverage since 2026-12-01).

## 0.26.0

### Minor Changes

- bd39f01: `md options-flow [symbol]`: Deribit option flow of BTC (default), ETH or SOL from `GET /v1/marketdata/options/flow`, the same answer as the MCP tool `options_flow`. `--by expiry` (default: one row per expiry, soonest first) or `--by time` (one row per `--interval 1m|5m|15m|1h|4h|1d` bucket, newest first); `--start`, `--end` (default: the last 24 hours, at most 366 days), `--expiry YYYY-MM-DD`, `--limit` up to 5000. Each row and the window's `total` carry `trades`, `call_volume` / `put_volume` (in the coin), `put_call_ratio`, `call_premium_usd` / `put_premium_usd`, `put_call_premium_ratio`, `call_net_premium_usd` / `put_net_premium_usd` (taker buys minus sells, USD: positive is net buying) and `net_premium_usd`. The table shows the expiry or bucket time, `trades`, `put_call_ratio`, the premiums and net premiums, with the total as its last row; `--json` prints the route's body.

## 0.25.1

### Patch Changes

- 0edaf4d: Table output (every command; never `--json` or piped output) prints time columns as UTC, e.g. `2026-12-01 08:00 UTC`, with seconds when they are not `:00`. Before, they printed as shortened numbers, such as `next_ts` as `1796.08B`.
  
  - **Which columns:** told by name, never by the size of the number. `ts`, `time`, `timestamp`, `expiry`, `as_of`, `since`, `until`, `ts_ms` / `from_ms` / `to_ms` / `since_ms` / `time_ms`, `block_time` / `chain_time` / `open_time` / `close_time`, and every `*_ts`, `*_at`, `*_since`, `*_until` (`next_ts`, `delist_ts`, `long_next_funding_ts`, `created_at`, ...).
  - **Not time columns:** `days_to_expiry`, `age_s`, `ping_ms` and `revenue_all_time` stay numbers.
  - **Unit:** seconds or milliseconds is read from the value, because one name carries either. `next_ts` is milliseconds on `md funding-now`; `next_funding_ts` is seconds on `md carry`.
  - **Special values:** 0 prints empty. A value that is no date between 1990 and 2100 prints as a number.

## 0.25.0

### Minor Changes

- f375e7a: New `md` commands and fields for the `/v1/marketdata` routes added since 0.24.0:
  
  - `md spreads-history <symbol> --a <venue> --b <venue>`: one pair's price spread over time from `GET /v1/marketdata/perp/spreads/history`, leg A's price over leg B's in basis points per bucket (`(A / B - 1) x 10,000`), any two venues, perp or spot (`--market-a`, `--market-b`), since 2026-05-30. `--interval 1h|4h|1d`, `--start`, `--end` (default: the last 7 days); `--a` and `--b` are required. Rows: `ts`, `open_bps`, `close_bps`, `avg_bps`, `high_bps_bound` / `low_bps_bound` (bounds, not observed values), `samples_a` / `samples_b`, `book_bps_a` / `book_bps_b`.
  - `md basis [symbol]`: every live dated future (quarterly, monthly, weekly) on binance, bybit, okx, deribit, gate and kraken from `GET /v1/marketdata/futures/basis`, with `basis` against `--ref index|spot|perp` (default `index`) and `apr`, the cash-and-carry yield to expiry before fees. `--exchange`, `--sort apr|expiry`, `--limit`.
  - `md funding-oi [symbol]`: each coin's current funding averaged across venues by open interest from `GET /v1/marketdata/perp/funding/oi-weighted` (`rate_8h`, `apr`, `oi_usd`, `venues`), largest open interest first. `--limit` up to 500.
  - `md funding-now`: the table shows the new fields. Per venue: `avg_apr_7d` / `avg_apr_30d`, `cum_1d` / `cum_7d` / `cum_30d` and `oi_usd`. On arbitrage pairs: `opportunity_age_h`, `stability_7d`, `spread_avg_7d_daily_pct` / `spread_avg_30d_daily_pct` and each leg's `next_daily_pct`.
  - In the table view of `md funding-now`, `md carry` and `md spreads`, a venue that is delisting or reduce-only is marked after its name, e.g. `binance (delisting 2026-12-08)` or `bybit (reduce_only)`. `--json` keeps the raw `market_status` and `delist_ts`.
  
  - Table output (every command, never `--json` or piped output) prints numbers below a thousand at up to 6 significant digits, with the float noise gone: `0.10950000000000001` prints as `0.1095`, and `0.0000259` stays `0.0000259`.
  
  The `vike`, `vike-perp-funding`, `vike-perp-overview` and `vike-perp-carry` skills name them.

## 0.24.0

### Minor Changes

- 8a211f4: `marketdata` (alias `md`): CEX perp market data from the REST API `/v1/marketdata`, one GET each with the same key (not an MCP tool; `--json` prints the route's body). `md funding <symbol>` (funding history, newest first: `--exchange`, `--start`, `--end`, `--limit` up to 5000), `md funding-now [symbol]` (each venue now; no symbol: the top 5 funding-arbitrage pairs), `md spreads [symbol]`, `md oi <symbol>` and `md long-short <symbol>` (`--exchange`, `--hours` 1-168), `md liquidations [symbol]` (forced liquidations on binance, bybit, okx, deribit and aster: `--exchange`, `--side long|short`, `--start`, `--end`, `--interval 1m|5m|15m|1h|4h|1d` for long/short totals per bucket, `--limit`), `md carry` (the carry screener: `--legs all|perp_perp|perp_spot`, `--direction funding|convergence`, `--costs none|fees|fees_slippage`, `--fee-bps`, `--slippage-bps`, `--horizon <hours>` sent as `horizon_h`, `--min-spread-pct` (default 0), `--sort net|gross`, `--limit` up to 500). In the table view of `md carry` and `md funding-now`, a rate at its venue's cap or floor prints as `<rate> capped`, and the funding interval as published (`8h assumed` where the venue publishes none); `--json` keeps the raw fields. `perp funding` and `perp spreads` are unchanged (MCP). New skill `vike-perp-carry`; the `vike`, `vike-perp-funding`, `vike-perp-overview`, `vike-perp-crowding`, `vike-daily-brief` and `vike-hl-asset-briefing` skills use `md oi` / `md long-short` where they used `vike-data call perp_open_interest` / `perp_long_short`.

## 0.23.0

### Minor Changes

- c5b5c49: `polymarket archive --category <c>`: the Polymarket archive's third layout, every market by Polymarket category (sports, crypto, weather, elections, finance, ...), the up/down series inside their category (crypto series under crypto; stocks, indices, FX and commodities under finance); `--asset`/`--tenor` work as before. The archive download link is valid for 1 day, not 7.

## 0.22.0

### Minor Changes

- b440e85: `hl orders` takes four new views. `walls`: the large orders (`--min-usd`, default $1M) of a `--symbol` and/or a `--wallet` last seen in a window (`--from`, `--to`, default 24 hours, at most 7 days) and what became of each, `filled`, `partially_filled`, `pulled` (left the book with no fill), `open` or `unknown` (`--kind both|resting|trigger`, `--outcome`, `--touch-bps`, `--market`, `--limit`, `--cursor`). `order_stats --address`: one wallet's walls in totals and per symbol, with `pulled_share` and `cancel_to_fill_ratio` (`--from`, `--to`, `--min-usd`, default $100k, `--market`). `squeeze`: one perp's price ladder at one instant, per bucket the resting book, the stops and the liquidations, and `pressure` (above 1 = a squeeze) (`--symbol`, `--at`, `--step-bps`, `--range-pct`, `--cohort-axis`, `--cohort`). `book_cohorts`: which cohorts own the book near the mid over time (`--symbol`, `--from`, `--to`, `--cohort-axis size|pnl`, `--band-bps 50|200|1000`, `--interval 5m|1h|1d`, `--market`). README and the vike, vike-hl-asset-briefing, vike-hl-trader-profile and vike-stream skills name them.
- 2b5d0fc: `alerts create` and `alerts edit` take the `hl_wallet_orders` type: one wallet's Hyperliquid orders placed in or gone from the book, private to the account (`--wallet`, required; `--min-usd`, the order's size x price, default 10000, at least 1000; `--token`; new `--side buy|sell` and `--events placed gone`, both by default; `--side ''` and `--events ''` clear them on edit). Each check is one `wallet_orders` event whose `data.orders` lists every order with the check's totals, 200 orders an event (`part` of `parts`); the full list is kept 1 hour, then the event carries the totals only (`data.orders_removed: true`). `alerts events` help says a page also ends at about 2 MB: page on with `--cursor` while `has_more` is true. README and the vike, vike-alerts-setup and vike-hl-trader-profile skills name the new type and the paging rule.

## 0.21.0

### Minor Changes

- 80498fd: `hl orders --view book`: one Hyperliquid symbol's order book at one instant, price levels best first (`--symbol`, `--at`, `--side both|bid|ask`, `--levels`, default 100, max 1000). `--market perp|spot` on the `open`, `clusters` and `book` views (a spot symbol is a pair, `HYPE/USDC`); `--cohort-axis` and `--cohort` on `open` too, whose rows now carry the owner's `sizeCohort`, `pnlCohort` and `pnlCumUsd`. `stream --filter kind=resting|trigger` is sent as one value (the `hl.order_walls` filter); the `vike-stream` skill names the walls' new fields (`kind`, `dex`, `source`, `trigger_type` / `trigger_px`, and on `disappeared` the `outcome` and `filled_usd`).

## 0.20.0

### Minor Changes

- `predictfun wallet-flows <address>`: one Predict.fun wallet's USDT deposits and withdrawals on BNB Chain (MCP tool `predictfun_wallet_flows`), newest first, with whole-history totals and the first funder.

## 0.19.0

### Minor Changes

- 0f67764: `predictfun` (alias `pf`): Predict.fun prediction markets on BNB Chain. `overview`, `markets` (`--status open|closed|resolved`, `--query`, `--sort volume_24h|newest`, `--limit`, `--cursor`), `market <market_id>`, `orderbook <market_id>`, `market-trades <market_id>` and `wallet-trades <address>` (`--limit`, `--cursor`), `wallet <address>` (positions and P&L) and `leaderboard` (`--window all|1d|7d|30d`, `--sort realized|volume|fills|unrealized`, `--limit`, `--offset`). Calls the MCP tools `predictfun_*`. New skills `vike-predictfun-markets`, `vike-predictfun-market-detail`, `vike-predictfun-trader` and `vike-predictfun-leaderboard`; the `vike` skill routes Predict.fun questions to them.

## 0.18.0

### Minor Changes

- 16ea0dc: `polymarket chainlink-prices <symbol>`: the Chainlink Data Streams prices that Polymarket's crypto up/down markets resolve on (btc, eth, sol, xrp, doge, bnb, hype, zec), since 2026-11-06 09:24 UTC. `--series price|twap60`, `--interval 1s|1m|5m|15m|1h|4h|1d` (above `1s`, one row per bucket: the first tick at or after its start), `--from-ms`, `--to-ms`, `--cursor`, `--limit`. Calls the MCP tool `polymarket_chainlink_prices`.

## 0.17.4

### Patch Changes

- `hl archive`: the help and skills name the three new daily datasets `positions_hourly`, `cohorts_hourly` and `wallets_hourly` (from 2026-05-01) beside `fills` and `positions`; `--date latest` stays `positions` only.

## 0.17.3

### Patch Changes

- a35aa92: Data-use text corrected: everything from the API, MCP, CLI and the Parquet files is covered by the Vike Terms of Service (personal use, publishing rules, commercial use by written agreement). README, package description, the archive skill and the example now say so.

## 0.17.2

### Patch Changes

- 217b4e6: Data-use text corrected: everything from the API, MCP, CLI and the Parquet files is covered by the Vike Terms of Service. README, package description, the archive skill and the example now say so.

## 0.17.1

### Patch Changes

- 35213ce: `hl market --view funding_rates`: every perp's latest funding rate, or with `--symbol` one perp's hourly history, HIP-3 markets such as `xyz:CL` included. The view is now listed in the help, `--order desc|asc` is new, and `--sort` takes `oi`, `rate` or `abs_rate` on this view.

## 0.17.0

### Minor Changes

- 17d2b82: `alerts create` / `alerts edit` take the four Polymarket alert types (`--type pm_wallet_trade | pm_market_trade | pm_price_move | pm_resolution`) and the market with `--condition-id`; `--direction` also applies to `pm_price_move`. Every alert type can now be e-mailed (`--channel email`). The `vike-alerts-setup` skill documents the Polymarket alerts, e-mail for Hyperliquid and Polymarket alerts, and the server's cap of 200 active alerts per account.

## 0.16.1

### Patch Changes

- 537b522: Skills for four new live stream channels (the server serves them from stream.vike.io; the CLI keeps no channel list, so `stream`, `stream check` and `stream events` take them as they are): `hl.top_positions` and `hl.closed_trades` (path `hl`), `hl.cohort_leverage` (path `hl-cohorts`) and `pm.positions` (path `polymarket`), and the new `leverage`, `liquidation_px` and `labels.tags` of `hl.positions` with its `min_leverage` and `tag` filters.
  
  - `vike-stream`: the channel table, what each new channel sends, its filters and volume, examples, and when each starts sending.
  - `vike-hl-trader-profile` (`hl.closed_trades` by wallet), `vike-hl-cohort-positioning` (`hl.cohort_leverage`, `hl.top_positions`), `vike-hl-liquidation-radar` (`hl.positions` with `min_leverage`), `vike-pm-market-diligence`, `vike-polymarket-trader` and `vike-polymarket-smart-money` (`pm.positions` by market or wallet), the umbrella routing and the README.
  - Fix: `vike-data stream ... --filter min_leverage=20` sent a list (`["20"]`), which the server refuses; it is a number now, like `min_usd`.

## 0.16.0

### Minor Changes

- 0a84307: Fifteen workflow skills (47 in all): playbooks that chain several commands for one question, each naming only commands and flags that exist in this release.
  
  - Wallets: `vike-wallet-who-is` (search, labels, ENS, the chain it is active on, `wallet exchange-usage`, counterparties), `vike-follow-the-money` (`call wallet_trace` with `direction: out`, the transfers, labels, stop rules, a live `chain.transfers` watch with `contract=false`), `vike-wallets-related` (labels, `wallet first-funder`, shared counterparties with exchanges and routers removed, a trace, confidence tiers).
  - Tokens: `vike-token-holder-diligence` (`call token_holders` with `sort: balance` for `supply_pct`, then labels and `token transfers --hide-contracts`), `vike-token-smart-money-trend` (the Ethereum smart-money screener at 24h / 7d / 30d / 90d, differenced into disjoint slices).
  - Hyperliquid: `vike-hl-cohort-positioning` (cohort metrics, the indices, the biggest positions with `--sort size`, live `hl.cohort_bias`), `vike-hl-cohort-backtest` (point-in-time labels, alignment, seams, controls), `vike-hl-trader-profile` (`hl wallet`, `wallet-trades`, `wallet-activity`, orders, TWAPs, liquidations, a live feed of its fills), `vike-hl-asset-briefing`, `vike-hl-liquidation-radar` (`--min-value-usd`, heatmap, live `hl.liq_risk` and `hl.liquidations`), `vike-hl-builder-intel`.
  - Perps, Polymarket, cross-market: `vike-perp-crowding` (funding, `call perp_open_interest` net of price, `call perp_long_short` per venue), `vike-pm-market-diligence` (search, order book, tape, trades with wallets, settlement, holders, a live feed), `vike-pm-l2-archive` (archive files, link, settlements to join), `vike-daily-brief`.
  - Existing skills: Base and HyperEVM on the token and wallet skills (the "Base not covered" hedges are gone; `wallet discover` on base and hyperevm needs `--window all`; `wallet summary` names its `chain` and `call wallet_summary` asks one); `token transfers` lists net buyers or sellers and takes `--hide-contracts`; `wallet balances` covers four chains and prices the native coin; `vike-polymarket-market-detail` describes what the tool returns (holders, trades with wallets, no quote or cohort block); `vike-perp-overview` reaches open interest and long/short with `call`; `search` resolves an ENS name; the umbrella routes every new playbook; eval questions for each.

## 0.15.0

### Minor Changes

- 531c0c8: Every MCP tool is reachable, and the event streams are too.
  
  - `vike-data call <tool> --args '{json}'` (or `--args-file`, `--timeout`) calls any MCP tool by name and prints its raw result, so integers above 2^53 stay exact.
  - A tool that refuses its input now exits 1 in every output mode; before, `--json` and piped output exited 0 with `{"error": ...}` on stdout.
  - `vike-data stream <hl|hl-cohorts|onchain|polymarket> --channel ... [--filter key=value] [--cursor c]` reads `wss://stream.vike.io/v1/stream/<path>`: the key goes in the `X-API-KEY` header, every ping is answered, `event` and `gap` frames print as NDJSON, and after any drop it reconnects from the last cursor of each subscription. It exits 1, without reconnecting, on `replaced (4410)` (another program took the key's connection), on `HTTP 401` / `4401`, and on a refused subscription. The CLI keeps no channel list: the server decides what each path serves, including the live candles (`stream hl --channel hl.candles --filter coin=BTC --filter interval=1m`) that replace `wss://data.vike.io/v1/stream`. `--filter` sends `true` / `false` as a yes/no. A replay the server cannot read (`catchup_unavailable`) is retried after 1, 2, 4, 8 and 15 s, then the subscription continues from now and names the skipped window; a reconnect after an open connection waits 1 s; a full stdout pauses the socket (pings are still answered); a closed pipe (`| head`) ends with exit 0. New dependency: `ws`.
  - `vike-data stream info`, `stream check <channel>` (the server's own validator, exit 1 when it refuses), `stream events <channel>` (stored events, 3 days) and `stream connections` (your recent connections) use the stream's MCP tools and open no socket.
  - `vike-data search <q>`: the vike.io search over tokens, wallets and entities, Hyperliquid traders, vaults and builders, Polymarket wallets and markets.
  - `vike-data hl`: `cohort-metrics`, `segments`, `wallet`, `wallet-activity`, `wallet-trades`, `leaderboard`, `liquidations`, `market` (with the `hourly` panel), `orders`, `twaps`, `ledger`, `leverage-changes`, `stats`, `hype-holders`, `builders`, `vaults`, `vault`, `archive`; a tool with several views takes `--view`.
  - `polymarket markets` takes `--view search --query ...` and `--view market --condition-id ...`; `token transfers` takes `--hide-contracts`; `candles hl` takes `--view export` and `--view latest` (the newest bar of every symbol; no symbol, window or limit is sent with it), and sends only the flags given; `perp top-traders --size` now defaults to 20 (max 100) and `perp find-position --limit` to 50 (max 500), as the server tools do, and `--sort` lists `account_value`, `long_pnl`, `short_pnl`. 68 of the server's 70 MCP tools now have a command; `perp_open_interest` and `perp_long_short` are reached with `call`.
  - `vike-data polymarket`: `market-trades`, `tape`, `orderbook`, `market-stats`, `settlement`, `settlements`, `archive`, `leaderboard`. `vike-data wallet`: `first-funder`, `exchange-usage`.
  - `vike-data alerts`: `events`, `resend`, `rotate-secret`, `test-webhook`; `create` and `edit` take `--type` (transfer and the five Hyperliquid types), `--address` / `--address-role`, `--wallet`, `--actions`, `--pnl-cohorts`, `--size-cohorts`, `--index`, `--threshold`, `--band`, `--direction`. `--chain` takes eth, bsc, base or hyperevm and no longer defaults to eth on the client (a Hyperliquid alert refuses a chain; the server still defaults a transfer alert to eth). Discord is gone from `--channel`: the server refuses it.
  - `vike-data whoami` is registered. `doctor` checks Node >= 22.12.0, the `engines` floor. The User-Agent carries the installed version (it said `vike-cli/dev` outside `npm run`) and is sent on `tools/list` and `initialize` too. The `sync-schema` npm script, whose file never existed, is gone.
  - Skills: a new `vike-stream` skill (32 in all); the umbrella routes the new commands, streams and `call`, and no longer tells agents to deny WebSockets, per-address alerts or a per-wallet Hyperliquid tool; the alert skills cover the Hyperliquid types, address alerts, four chains and no Discord; the webhook check accepts either signature during a secret rotation.

## 0.14.0

### Minor Changes

- 62464b9: Skills audit (2026-10-19). `vike-data perp find-position` now sends `symbol` to `hl_position_match` (the tool renamed `coin` on 2026-10-19; the `--coin` flag is unchanged). Help text no longer claims six balance chains, "10+" label providers or "spot-perp" spreads. 36 skills become 31: `vike-router` folds into the umbrella `vike`; `vike-perp-funding-arb` + `vike-cross-venue-perps` become `vike-perp-funding`; `vike-perp-screener` + `vike-perp-spread-arb` become `vike-perp-overview`; `vike-polymarket-screener` folds into `vike-polymarket-smart-money`; `vike-hl-trader-profile` folds into `vike-hl-top-traders`. Installed copies of the removed skills need `npx skills add vike-io/vike-data-cli` again. The audit's errors are corrected in the skill text: the umbrella (tool and chain lists, page sizes, ENS direction, command names, alert semantics, credits, rate limit of 20,000 requests per hour), token skills (`bought` is every inbound transfer, read `net_tokens`; real columns; fixed 10 rows; native coin as the zero address; screener `holders` counts active wallets; no ascending sort), wallet trace (edge direction is `out_usd` / `in_usd`), label provenance (6 sources plus heuristic, `found: false`), Hyperliquid top traders (percent units, realized-only ROI, no per-wallet HL tool), wallet summary / balances / discover / batch / transactions output shapes, and the Polymarket output keys.

### Patch Changes

- 7aba637: The default MCP endpoint is now `https://data.vike.io/mcp`, the server's published address (same server, tools, key and hourly budget). `VIKE_MCP_URL` still overrides it; the older `https://vike.io/mcp` keeps answering while it is retired.

## 0.13.1

### Patch Changes

- Skills: `allowed-tools` is `Bash(vike-data:*)` and `vike-core` requires the `vike-data` binary. 0.13.0 renamed the command but left all 35 skills granting `Bash(vike:*)`, which does not match `vike-data …`, so an agent was asked to approve, or was refused, every call.

## 0.13.0

### Minor Changes

- The command is `vike-data`. The `vike` binary is removed with no alias: run `vike-data init`, `vike-data token search PEPE` and so on. README, `--help`, error messages and all 36 skill playbooks now name `vike-data`; installed skills that still call `vike` need `npx skills add vike-io/vike-data-cli` again. The skill names, the umbrella skill `vike` and its install path `~/.claude/skills/vike/` are unchanged.

## 0.12.1

### Patch Changes

- e4f4b6c: package.json description and keywords now describe the free Data API (Polymarket L2 Parquet archive, Hyperliquid, labelled wallets, MCP). `vike doctor` / `vike init` no longer assume `/mcp` answers `initialize` without a key: with no key the check fails with the "No API key" message, and `vike init` reports a rejected key instead of printing ok. The postinstall hint links https://vike.io/data/ and the API-keys page instead of the dead https://vike.io/api.
- e4f4b6c: README: answer-first summary of the free Vike Data API, a Free datasets section with direct links, MCP setup, the full command list, and an examples/ folder (Polymarket archive, Hyperliquid cohorts, DuckDB).
- 7f4be01: Umbrella skill: add a plain what-it-is-for paragraph, describe the MCP connector instead of a raw HTTP POST, and fix the tool count (31).
- 31952b5: Umbrella skill: add a 'What it does and who it is for' section (the marketplace check looks for a prose paragraph there).
- ffb25f3: Skills: replace links to sibling skills with their names, so a skill imported on its own (e.g. a marketplace bundle of `skills/vike`) has no dead links.

## 0.12.0

### Minor Changes

- 6a41844: Remove the commands and skills whose MCP tool the server no longer offers: `vike funds` (`fund_holdings`), `vike defi` (`defi_positions`), `vike ohlcv` (`ohlcv`), `vike token chart` (`token_chart`), `vike options flow` (`options_flow`) and `vike web search|fetch` (`web_search`, `web_fetch`), plus the `vike-fund-holdings`, `vike-defi-positions`, `vike-ohlcv`, `vike-options-flow`, `vike-web-search`, `vike-web-fetch` and `vike-web-research` skills and every cross-reference to them.
  
  Add `vike candles hl <symbol>` and `vike candles polymarket <token_id>` (the `hl_ohlcv` and `polymarket_ohlcv` tools) and the `vike-candles` skill.

## 0.11.0

### Minor Changes

- 1082cc5: Add `vike-data` as a second command name, alongside `vike`.

  `vike` collides with the Vike Trader multicall binary, which is also called
  `vike` — two different programs, both ours, one name on PATH. Anyone running the
  trading platform and this CLI on the same machine gets whichever the shell finds
  first.

  This is ADDITIVE: `vike` keeps working exactly as before, so nothing installed
  today breaks. `vike-data` is the unambiguous name to move to, and the one the
  docs should teach from here.

All notable changes are documented here. Entries follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 0.10.0 — commander 15 + Node 22.12 floor (drops Node 20)

- **Dependency:** `commander` 14 → 15 (via Dependabot #8). Commander 15 is ESM-only and requires Node ≥22.12; the CLI was already ESM (`"type": "module"`) and uses no `--no-*` options, so command behavior is unchanged.
- **Breaking (environment):** minimum supported Node.js is now **22.12.0** (was 20). Node 20 dropped from the CI matrix. Node-20 users should upgrade Node or pin to `0.9.x`.
- Also merged Dependabot #7 (dev-deps: eslint/vitest lockfile bump).

## 0.9.0 — `vike ohlcv` (CEX historical candles)

- **`vike ohlcv <symbol>`** (new command, wraps the new `ohlcv` MCP tool). Historical CEX candles for a canonical ticker (`BTC`) or exchange pair (`BTCUSDT`) across any timeframe (1m–1w), spot or perp. Flags: `--interval`, `--exchange` (binance/bybit/okx/gate/kucoin/coinbase/mexc/pyth, or omit for the merged best-source series), `--market`, `--start`/`--end`, `--limit` (max 5000), and `--cursor` paging. Look-ahead-safe — the in-progress bucket is excluded. Distinct from `vike token chart`, which serves DEX candles by **contract address** at 5/30/120-min only.
- **First live e2e test** (`tests/ohlcv.e2e.test.js`) hitting `vike.io/mcp`; `vitest.e2e.config.js` now auto-loads a gitignored `.env` for `VIKE_API_KEY` (real env vars still win). Coverage + `--help` tests updated.
- New skill playbook `vike-ohlcv` (registered in `skills.sh.json`); routing/command maps updated across root `SKILL.md`, `vike-router`, `README`, and `AGENTS`. Eval questions added for historical-data fetch + an `ohlcv`-vs-`token chart` trap. Total: 41 skills (was 40), 36 MCP tools (was 35).

## 0.8.0 — HL share-card reverse-lookup + multi-IDE installer + SKILL.md hardening

- **`vike perp find-position`** (new command, alias for the new `hl_position_match` MCP tool). Reverse-lookup a Hyperliquid open position from share-card details: paste `coin + side + leverage + entry` and get the wallet(s) holding a matching open position back. Walks widening entry tolerance bands (tight 0.05% → loose 0.5% → fallback 1.0%) with leverage tolerance ±0.5; tie-break by closest mark price. Returns `tolerance_used` so callers can flag low-confidence matches. Backed by `position_snapshots_latest` — near-real-time, no new schema.
- **`vike install`** (new command). One-shot multi-IDE skill drop: `--claude` writes `~/.claude/skills/vike/SKILL.md`; `--cursor` / `--copilot` / `--agents` update marker-fenced blocks in `.cursorrules` / `.github/copilot-instructions.md` / `AGENTS.md` (idempotent — re-running replaces the block, never clobbers surrounding user content). `--all` writes every target at once.
- **Root `SKILL.md` hardening**: added a "Critical Rules" block (8 hard rules agents most often violate), per-service "Historical Data Availability" tables (transfers per chain, prices per venue, HL perps, CEX perps, Polymarket — so agents stop over-promising data we don't have), and UTM-tagged signup links for attribution.
- New skill playbook: `vike-hl-position-match`. Total: 40 skills (was 39), 35 MCP tools (was 34).

## 0.7.3 — agent-discoverable SKILL.md + auto GH releases

- **Root-level `SKILL.md`** — single agent-discoverable entry point covering all 34 MCP tools, auth flow, intent → tool routing table, and per-service tool reference. Ships in the npm package so installing `@vike-io/cli` also installs the skill. Existing per-tool playbooks under `skills/` are unchanged and cross-linked from the root.
- **GH releases now created automatically** on `v*` tag push (release.yml). Previously every tag from v0.5.0 onward was published to npm but never created a corresponding github.com/vike-io/vike-cli/releases entry.

## 0.7.2 — telemetry wired

- **Telemetry skeleton turned on**: Commander `preAction`/`postAction` hooks emit `command_succeeded` (with command name, kebab-cased flag names, duration_ms, cli_version); `parseAsync().catch` emits `command_failed`. Default endpoint is `https://vike.io/api/cli-telemetry`. Honors `DO_NOT_TRACK=1` / `VIKE_NO_TELEMETRY=1` / `CI` / `NODE_ENV=test`.
- **Lint cleanup**: dropped 4 stale unused-vars in `src/telemetry.js` and `src/update-check.js` (the cause of red CI on 0.7.0 + 0.7.1).
- **Dependency bumps** (via Dependabot, all green): `commander ^14`, `eslint ^10`, `vitest ^4`, `actions/checkout v6`, `actions/setup-node v6`.

## 0.7.1 — eval harness v2 + help tweaks + SQL fix

- **Eval schema upgraded** (`evals/questions.yaml`): multi-command list, per-skill tag, multi-step flag, word-boundary forbidden matching. Per-skill scoring breakdown + single-vs-multi-step split in the runner output.
- **10 new multi-step questions** exercising composite playbook skills (smart-money-discovery, wallet-portfolio, polymarket-screener, perp-screener, hl-trader-profile, alerts-setup, etc.) — 32 questions total.
- **Help discoverability tweaks**: `wallet counterparties --limit` and `wallet balances --min-usd` descriptions improved (eval surfaced both as commonly-missed flags).
- **Backend bug fix shipped (server-side)**: `wallet_transactions` returned 0 rows due to ClickHouse SELECT-alias shadowing — fixed in monorepo, deployed to prod.

## 0.7.0 — 5 new commands (transactions, compare, trace, batch, screener)

- **`vike wallet transactions <address>`** (alias `txs`) — raw per-wallet transfer list with `--direction in|out|all`, `--days`, `--min-usd`, `--token` filters.
- **`vike wallet compare <a> <b>`** — diff two wallets (shared counterparties + shared tokens within a window).
- **`vike wallet trace <address>`** — counterparty graph traversal, depth 1-5, width 1-10, with min-USD threshold.
- **`vike wallet batch <addr1> <addr2> ...`** — bulk label + 30d summary lookup for up to 100 addresses, preserves input order.
- **`vike token screener`** — token discovery filter ranked by volume / net inflow / holders / smart-money inflow.
- 5 new SKILL.md playbooks: `vike-wallet-transactions`, `vike-wallet-compare`, `vike-wallet-trace`, `vike-wallet-batch`, `vike-token-screener`.

Total: 38 skills (was 33), 34 MCP tools (was 29).

## 0.6.0 — infra hardening + observability + skill eval harness

Mostly internal-quality improvements; no new commands. Backbone for everything that follows.

**New infra**

- **Background update-check** — silent detached subprocess polls the registry once/day; next-run prints `Update available: X.Y.Z → A.B.C`. Honors `NO_UPDATE_NOTIFIER` / `CI` / `VIKE_NO_UPDATE_CHECK`.
- **First-run-after-upgrade notice** — one-time `Updated to X.Y.Z` print.
- **Telemetry skeleton** — anonymous UUID + 30-min session ID, fire-and-forget. NO sink endpoint wired yet (events drop silently); shape is stable so we can flip it on without refactoring. Opt-out via `DO_NOT_TRACK=1` or `VIKE_NO_TELEMETRY=1`.
- **Centralized chain registry** (`src/chains.js`) — `ALL_CHAINS`, `EVM_CHAINS`, `WALLET_CHAINS`, `CHAIN_ALIASES`, `normaliseChain()`, `isEvmAddress()`.

**Testing + release safety**

- Two-tier vitest config — `npm test` (unit/integration, <30s) vs `npm run test:e2e` (live MCP, up to 2 min).
- Four meta-tests added: shebang, pack-and-install (catches missing `files`), CLI help for every command, command coverage regression.
- Pretest changeset validator — hard-fails on wrong package name in changeset frontmatter; warns on missing changeset.
- Postinstall script hardened — global-install + TTY gates, always `exit 0`.

**Skill quality evals (preview)**

- `evals/` directory with a `uv run`-script harness: A/B-tests every question against `vike --help` only vs `vike --help + SKILL.md`. Scores per question; aggregates a Δ for each skill. If a skill doesn't move the score, it shouldn't ship. Run: `uv run --script evals/runner.py` (needs `ANTHROPIC_API_KEY`).
- 14 starter questions in `evals/questions.yaml`.

**Security**

- `SECURITY.md` published (report at security@vike.io; 48h ack, 7d critical-fix SLA).
- `CODEOWNERS` file (single-maintainer for now; security-sensitive paths called out).
- Dependabot weekly PRs for npm + GitHub Actions deps.
- `npm audit --audit-level=high` added to CI.

## 0.5.0 — initial public release

AI-agent CLI for vike.io on-chain analytics, perpetuals, options flow, and prediction-market data across 11 chains.

**15 command groups, 29 backing MCP tools, 33 SKILL.md playbooks** for Claude Code, OpenClaw, Cursor, GitHub Copilot, and other agent runtimes.

```
vike token   search | transfers | chart | holders
vike wallet  summary | discover | counterparties | pnl-history | balances | ens
vike perp    funding | spreads | top-traders
vike options flow
vike polymarket markets | market | wallet | smart-money
vike funds | labels | defi
vike web     search | fetch
vike alerts  list | channels | create | edit | delete | register-webhook
vike init | doctor | schema | whoami | login | logout
```

Skill discovery: agents auto-discover skills from the `skills/` folder. Manual install: `npx skills add vike-io/vike-cli`.
