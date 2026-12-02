---
"@vike-io/cli": minor
---

`--min-oi-usd` on `hl market --view funding_rates` and `hl hip3`, `--min-usd` on `hl leverage-changes`: the server's new size floors (since 2026-12-02 a `rate` / `abs_rate` / `basis` / `abs_basis` ranking leaves out markets under $500,000 of open interest, and the market-wide leverage feed positions under $10,000, one wallet's none; `0` lifts either). The skills `vike-hl-market-stats`, `vike-hl-hip3` and `vike-hl-leverage-shifts` describe the floors instead of telling the reader to filter thin markets by hand.
