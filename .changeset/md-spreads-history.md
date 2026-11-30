---
"@vike-io/cli": minor
---

New `md` commands and fields for the `/v1/marketdata` routes added since 0.24.0:

- `md spreads-history <symbol> --a <venue> --b <venue>`: one pair's price spread over time from `GET /v1/marketdata/perp/spreads/history`, leg A's price over leg B's in basis points per bucket (`(A / B - 1) x 10,000`), any two venues, perp or spot (`--market-a`, `--market-b`), since 2026-05-30. `--interval 1h|4h|1d`, `--start`, `--end` (default: the last 7 days); `--a` and `--b` are required. Rows: `ts`, `open_bps`, `close_bps`, `avg_bps`, `high_bps_bound` / `low_bps_bound` (bounds, not observed values), `samples_a` / `samples_b`, `book_bps_a` / `book_bps_b`.
- `md basis [symbol]`: every live dated future (quarterly, monthly, weekly) on binance, bybit, okx, deribit, gate and kraken from `GET /v1/marketdata/futures/basis`, with `basis` against `--ref index|spot|perp` (default `index`) and `apr`, the cash-and-carry yield to expiry before fees. `--exchange`, `--sort apr|expiry`, `--limit`.
- `md funding-oi [symbol]`: each coin's current funding averaged across venues by open interest from `GET /v1/marketdata/perp/funding/oi-weighted` (`rate_8h`, `apr`, `oi_usd`, `venues`), largest open interest first. `--limit` up to 500.
- `md funding-now`: the table shows the new fields. Per venue: `avg_apr_7d` / `avg_apr_30d`, `cum_1d` / `cum_7d` / `cum_30d` and `oi_usd`. On arbitrage pairs: `opportunity_age_h`, `stability_7d`, `spread_avg_7d_daily_pct` / `spread_avg_30d_daily_pct` and each leg's `next_daily_pct`.
- In the table view of `md funding-now`, `md carry` and `md spreads`, a venue that is delisting or reduce-only is marked after its name, e.g. `binance (delisting 2026-12-08)` or `bybit (reduce_only)`. `--json` keeps the raw `market_status` and `delist_ts`.

- Table output (every command, never `--json` or piped output) prints numbers below a thousand at up to 6 significant digits, with the float noise gone: `0.10950000000000001` prints as `0.1095`, and `0.0000259` stays `0.0000259`.

The `vike`, `vike-perp-funding`, `vike-perp-overview` and `vike-perp-carry` skills name them.
