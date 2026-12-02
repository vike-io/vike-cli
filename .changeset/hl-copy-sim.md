---
"@vike-io/cli": minor
---

`hl copy-sim <address>` (`GET /v1/hyperliquid/wallets/{address}/copy-sim`, the MCP tool `hl_wallet` view `copy_sim`): would copying this Hyperliquid wallet have made money? A minute-by-minute replay of its perps (HIP-3 included, from 2026-01-01) against a copier with `--capital`, `--ratio`, `--delay 1m|5m|15m|1h|4h`, `--slippage-bps`, `--fee-bps` and an optional `--leverage` cap, over `--start`/`--end` (default the last 30 days) and `--symbols`. The table is leader vs copier PnL, return, max drawdown, trades, fees, funding, slippage and liquidation, then `capture_ratio` and the caveats that are not zero; `--json` is the whole answer. New skill `vike-hl-copy-sim` (53 skills); `vike-hl-top-traders` and `vike-hl-trader-profile` point to it; the umbrella `vike` skill routes to it; a new eval question.
