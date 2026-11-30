---
name: vike-perp-carry
description: Cross-venue perp carry after costs. Long the cheaper perpetual on one venue and short the dearer one on another; each pair is scored by the price gap it captures plus the funding it earns, as gross and net APR, with fees, net dollars and break-even hours. Also the funding history that shows whether a funding gap lasts. Use when the user asks "is this arb worth it after fees" / "best carry trade right now" / "net APR of a cross-exchange perp trade" / "how long until it breaks even" / "has BTC funding on Binance been positive all week".
allowed-tools: Bash(vike-data:*)
---

# vike-perp-carry

`vike-data md` reads the REST API `/v1/marketdata` (CEX perps, 1 credit a call). `md carry` is the carry screener. `md funding` is one symbol's funding history, for checking that a funding gap is more than one print. Pass the base asset (`BTC`, not `BTCUSDT`); venues are lower case.

## Commands

```bash
vike-data md carry --json                                      # defaults: --costs fees_slippage --horizon 48 --min-spread-pct 2 --sort net --limit 50
vike-data md carry --costs fees --fee-bps 5 --horizon 24 --json
vike-data md carry --min-spread-pct 0.5 --sort gross --limit 20 --json
vike-data md funding BTC --exchange binance --start 2026-11-23 --json   # one venue's settled funding since a date, newest first
vike-data md funding-now BTC --json                                     # every venue's funding now
```

- `--costs`: `none` (net equals gross), `fees` (taker fees, entry and exit on both legs) or `fees_slippage` (fees plus slippage on all four fills, the default).
- `--fee-bps` (0-100) replaces every venue's own taker fee. It is refused with `--costs none`.
- `--slippage-bps` (0-100, default 2) is accepted only with `--costs fees_slippage`.
- `--horizon` is the holding period in hours (1-720, sent as `horizon_h`): funding accrues over it, and both APRs are annualised from it.
- `--min-spread-pct` (0-25) is the smallest PRICE gap between the two legs, in percent. It is not a funding spread.
- Any flag the route does not take is a 400. A refusal exits 1 with the server's message.

## Reading the answer

The envelope has `as_of` (unix seconds of the prices), the inputs as applied, `notional_usd` (1000) and `rows`. Each row has:

- `symbol`; `long_venue` / `short_venue` with their `_price`, `_funding_rate` (one settlement), `_interval_h`, `_rate_8h`, `_apr` and `_next_funding_ts`;
- `spread_pct`: the price gap; `funding_spread_24h_pct`: what the pair's funding earns in 24 hours;
- `spread_capture_usd` (the gap, captured when prices meet), `net_funding_usd` (over the horizon), `fees_usd` (the costs) and `net_usd`, all for $1,000 on EACH leg;
- `gross_apr` and `net_apr`, both **fractions of the capital on both legs** (0.25 = 25 % a year; 3.19 = 319 %);
- `breakeven_h`: hours of funding needed to pay the costs the gap does not. 0 means the gap alone pays them; `null` means funding never does;
- `min_leg_vol_usd` (only legs with $1M+ of 24-hour volume are listed) and `funding_missing` (a leg's venue printed no funding within the hour, so that leg counts none).

How to read it:

- **Lead with `net_usd` for the horizon and `net_apr`, not `gross_apr`.** Say which `--costs` and `--horizon` you used.
- A large APR on a short horizon is mostly a one-off gap capture annualised: a 2.6 % gap over 48 hours reads as hundreds of percent a year. It is not repeatable. Quote `net_usd` per $1,000 a leg next to it.
- `spread_capture_usd` assumes the two prices meet within the horizon. If they do not, only `net_funding_usd` is earned, and the exit pays the costs.
- Funding is the rate now, not a forecast. Run `md funding <SYM> --exchange <venue>` for both legs and check that the sign held over recent days. In those rows `apr` is also a fraction, and `rate_8h` puts 1h, 4h and 8h venues on one scale.

## Anti-patterns

- Don't present `gross_apr` as the return, and don't read an APR fraction as percent (0.25 is 25 %, not 0.25 %).
- Don't compare rows fetched with different `--costs` or `--horizon`.
- Don't call a wide gap free money. Gaps above 25 % are dropped as ticker collisions, and a 2-25 % gap on a thin pair can be a different contract or a stale venue. Check `min_leg_vol_usd` and both prices.
- Don't treat a row as risk-free: the two legs sit on two venues, each with its own margin, liquidation and transfer risk.
- Don't extrapolate one funding print to a year without the history check above.

## Pairs well with

- `vike-perp-funding` for each venue's funding of one symbol and the pre-ranked funding-arbitrage list
- `vike-perp-overview` for the widest price gaps, open interest and long/short
- `vike-perp-crowding` to see whether the side you would short is crowded
