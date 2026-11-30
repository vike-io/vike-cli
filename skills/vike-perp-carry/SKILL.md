---
name: vike-perp-carry
description: Funding carry across perp venues after costs - long the venue that pays the least funding, short the one that pays the most, ranked by gross and net APR with the fees and the hours it takes to earn them back, plus the funding history that shows whether a spread lasts. Use when the user asks "is this funding arb worth it after fees" / "best carry trade right now" / "net APR of a funding arb" / "how long until a funding trade breaks even" / "has BTC funding on Binance been positive all week".
allowed-tools: Bash(vike-data:*)
---

# vike-perp-carry

`vike-data md` reads the REST API `/v1/marketdata` (CEX perps, not an MCP tool). `md carry` ranks funding carry trades with the costs taken off; `md funding` is the funding history of one symbol, to check that a spread is not one print. Base asset only (`BTC`, not `BTCUSDT`); venues are lower case.

## Commands

```bash
vike-data md carry --json                                                   # server defaults
vike-data md carry --costs fees_slippage --horizon 48 --sort net --json     # fees and slippage spread over 48 hours
vike-data md carry --costs fees --fee-bps 5 --min-spread-pct 0.1 --limit 20 --json
vike-data md funding BTC --exchange binance --start 2026-11-23 --json       # one venue's funding prints since a date
vike-data md funding-now BTC --json                                         # every venue's funding now
```

`--costs`: `none` (net equals gross), `fees`, `fees_slippage`. `--fee-bps` and `--slippage-bps` are per fill, in basis points. `--horizon` is the holding period in hours (sent as `horizon_h`). `--sort net|gross`.

## Reading the rows

- Each row carries `gross_apr` (funding alone) and `net_apr` (after `--costs` over `--horizon`), `fees_usd`, and the hours the funding takes to pay the costs back (break-even). Run once with `--json` and name the fields as the server spells them.
- **Quote `net_apr`, not `gross_apr`, as "what the trade earns".** A row with a high `gross_apr` and a break-even longer than `--horizon` loses money over that holding period.
- `net_apr` depends on the horizon: the same costs over 8 hours weigh six times what they weigh over 48. Say which `--horizon` and `--costs` you used.
- Funding is the rate now, not a forecast. Before calling a row a trade, run `md funding <SYM> --exchange <venue>` for both legs and check the sign held over the last days.
- An APR is an annualised rate: a 30% APR held 48 hours earns about 30 x 48 / 8760 = 0.16% of notional, before costs if you read `gross_apr`.

## Anti-patterns

- Don't present `gross_apr` as the return; it ignores fees, slippage and the two legs' entry and exit.
- Don't compare rows run with different `--costs` or `--horizon`.
- Don't extrapolate one funding print to a year without the history check above.
- Don't treat a carry row as risk-free: the two legs sit on two venues, with margin, liquidation and transfer risk on each.

## Pairs well with

- `vike-perp-funding` for the per-venue funding of one symbol and the pre-ranked arb list
- `vike-perp-overview` for cross-venue price gaps, open interest and long/short
- `vike-perp-crowding` to see whether the side you would short is crowded
