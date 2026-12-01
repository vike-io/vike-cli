---
"@vike-io/cli": minor
---

`md options-flow [symbol]`: Deribit option flow of BTC (default), ETH or SOL from `GET /v1/marketdata/options/flow`, the same answer as the MCP tool `options_flow`. `--by expiry` (default: one row per expiry, soonest first) or `--by time` (one row per `--interval 1m|5m|15m|1h|4h|1d` bucket, newest first); `--start`, `--end` (default: the last 24 hours, at most 366 days), `--expiry YYYY-MM-DD`, `--limit` up to 5000. Each row and the window's `total` carry `trades`, `call_volume` / `put_volume` (in the coin), `put_call_ratio`, `call_premium_usd` / `put_premium_usd`, `put_call_premium_ratio`, `call_net_premium_usd` / `put_net_premium_usd` (taker buys minus sells, USD: positive is net buying) and `net_premium_usd`. The table shows the expiry or bucket time, `trades`, `put_call_ratio`, the premiums and net premiums, with the total as its last row; `--json` prints the route's body.
