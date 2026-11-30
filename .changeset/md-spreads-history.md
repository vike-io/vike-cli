---
"@vike-io/cli": minor
---

`md spreads-history <symbol> --a <venue> --b <venue>`: one pair's price spread over time from `GET /v1/marketdata/perp/spreads/history`, leg A's price over leg B's in basis points per bucket (`(A / B - 1) x 10,000`), any two venues, perp or spot (`--market-a`, `--market-b`), since 2026-05-30. `--interval 1h|4h|1d`, `--start`, `--end` (default: the last 7 days). Rows: `ts`, `open_bps`, `close_bps`, `avg_bps`, `high_bps_bound` / `low_bps_bound` (bounds, not observed values), `samples_a` / `samples_b`, `book_bps_a` / `book_bps_b`. `--a` and `--b` are required. The `vike` and `vike-perp-overview` skills name it.
