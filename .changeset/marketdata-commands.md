---
"@vike-io/cli": minor
---

`marketdata` (alias `md`): CEX perp market data from the REST API `/v1/marketdata`, one GET each with the same key (not an MCP tool; `--json` prints the route's body). `md funding <symbol>` (funding history: `--exchange`, `--start`, `--end`, `--limit`), `md funding-now [symbol]` (each venue now; no symbol: the funding-arbitrage ranking), `md spreads`, `md oi <symbol>`, `md long-short <symbol>`, `md carry` (`--costs none|fees|fees_slippage`, `--fee-bps`, `--slippage-bps`, `--horizon <hours>` sent as `horizon_h`, `--min-spread-pct`, `--sort net|gross`, `--limit`). `perp funding` and `perp spreads` are unchanged (MCP). New skill `vike-perp-carry`; the `vike`, `vike-perp-funding` and `vike-perp-overview` skills name the `md` commands.
