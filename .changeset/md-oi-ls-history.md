---
"@vike-io/cli": minor
---

`md oi` and `md long-short` read history: `--start` / `--end` (ISO-8601 like `2026-11-01` or `2026-11-01T08:00:00Z`, or unix seconds) for a window in the past, and `--interval 1h|4h|1d` (the last print per bucket; 4h and 1d start at 00:00 UTC). `--hours` now goes up to 8760 (a year). `--hours` with `--start`/`--end`, or `--interval` without a window, is a 400 from the API. History from 2026-04-10, at most 10,000 buckets a venue per request; the answer carries the window's `start` and `end`.
