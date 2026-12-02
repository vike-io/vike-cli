---
name: vike-wallet-positions
description: Show what one wallet made or lost on each token it traded on Ethereum, BSC, Base or HyperEVM - per token the amount and USD bought and sold, average buy and sell price, realized profit, the balance held now with its value and unrealized profit - plus its total realized and unrealized PnL and how many tokens were profitable. Use when the user asks "what did this wallet make on each token" / "is 0x... in profit" / "what is it holding and at what cost" / "its biggest wins and losses" / "what is its average entry on PEPE".
allowed-tools: Bash(vike-data:*)
---

# vike-wallet-positions

Per-token positions with average-cost PnL for one wallet on one chain, worked out day by day from its priced transfers: trades set the cost and realize profit or loss, plain transfers never do. 1 request per call. The `totals` cover every token the wallet moved; `positions` are the top `limit` rows by the chosen sort.

## Example questions

- "Is 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 in profit on Ethereum?"
- "What are this wallet's five biggest losses on BSC?"
- "What does it hold right now and at what average entry?"

## Call it

Use the first of these that is available:

1. **MCP:** the `wallet_positions` tool with `address`, `chain` (`ethereum`, `bsc`, `base`, `hyperevm`; default `ethereum`), `sort` (`realized`, `unrealized`, `value`; default `realized`), `order` (`desc` biggest first, `asc` biggest losses first) and `limit` (1-100, default 20).
2. **CLI:** there is no command of its own; `call` prints the tool's raw JSON:
   ```bash
   vike-data call wallet_positions --args '{"address":"0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045","chain":"ethereum","sort":"value","limit":10}'
   vike-data call wallet_positions --args '{"address":"0x...","chain":"bsc","sort":"realized","order":"asc","limit":5}'   # biggest losses
   ```
3. **curl:** the credential is `VIKE_API_KEY`, else `api_key` or `anon_token` from `~/.vike/config.json` (Windows `%USERPROFILE%\.vike\config.json`); with none, get a free anonymous token with `curl -s -X POST https://data.vike.io/v1/anon -H 'Content-Type: application/json' -d '{"source":"skill-curl"}'` and save its `token` there as `"anon_token"` (see `vike-core`).
   ```bash
   curl -s "https://data.vike.io/v1/onchain/wallets/$A/positions?chain=ethereum&sort=unrealized&limit=20" -H "X-API-KEY: $TOKEN"
   ```

`limit` is 1-100: above it the tool (MCP and `call`) answers `limit must be between 1 and 100, got N` and the REST route HTTP 422.

## Reading the answer

- `method`: one sentence saying how the figures are worked out; quote it when the user asks how.
- `totals`: `realized_pnl_usd`, `unrealized_pnl_usd` (over the tokens where it is known), `tokens_traded` (tokens with a priced transfer), `tokens_profitable`, `tokens_cost_unknown` (positions whose cost is partly or wholly unknown), `as_of` (the newest transfer counted). Quote these for "is it in profit".
- `positions[]`: `token_address`, `symbol`, `name`, `bought_qty`, `bought_usd`, `sold_qty`, `sold_usd` (trades only), `transferred_in_qty`, `transferred_in_usd`, `transferred_out_qty`, `transferred_out_usd` (plain transfers), `avg_buy_price`, `avg_sell_price` (USD per token, over trades), `realized_pnl_usd`, `balance` (read from the chain now), `price_usd` (latest daily price), `value_usd`, `avg_cost_usd` (cost per unit of what it holds, per the records), `unrealized_pnl_usd` = the units held at a known cost x (price_usd - avg_cost_usd), `unknown_cost_qty`, `cost_basis` (`known`, `partial`, `unknown`). `null` = not known (no price, or no known cost).
- The chain's coin and its wrapped token (WETH, WBNB, WHYPE) are ONE row under `0x0000000000000000000000000000000000000000`.
- `found: false`: no priced transfer on that chain; try the chain the wallet is active on.

## How the PnL is counted (say it when it matters)

- **A trade** is a transfer in a transaction that moved another priced asset the other way (a swap), or one to or from a DEX pool, a DEX router or an exchange (a deposit counts as a sale, a withdrawal as a buy, at that day's price). It sets the cost when it comes in and realizes profit or loss when it goes out.
- **Any other transfer** (a gift, a payment, a move between the owner's own wallets, a bridge, a donation) comes in at that day's price and goes out at its average cost: it is never a gain or a loss.
- **In date order**: a sale is matched only against units that came in before it. Units with no recorded priced acquisition (a genesis or presale allocation, a mint or airdrop before the token had a price, coin received by an internal contract call) have no known cost: they realize nothing, are counted in `unknown_cost_qty`, and `cost_basis` says `partial` or `unknown`. Say so instead of calling the position a profit or a loss. On Ethereum `0xd8dA6BF2...6045` (vitalik.eth) reads about +$142 realized on ETH with ~74,000 ETH of unknown cost, not a loss: he gave his ETH away, he did not sell it.
- A transfer with no USD price is not counted at all.
- Ethereum stablecoins and disabled tokens are left out.

## Answer template

> On `<chain>`, `<address>` moved `<tokens_traded>` tokens, `<tokens_profitable>` profitable: realized `$<realized>`, unrealized `$<unrealized>` (to `<as_of>`; cost unknown on `<tokens_cost_unknown>`). Biggest: `<symbol>` bought `<qty>` at `$<avg_buy>`, sold at `$<avg_sell>`, realized `$<r>`, holds `<balance>` worth `$<value>` at a cost of `$<avg_cost>` (`$<unrealized>`). Average cost from on-chain transfers; plain transfers are never a gain or a loss.

## Errors

- `sort must be one of realized, unrealized, value and order desc or asc`, exit 1: fix the value.
- `{"error":"address is required"}`: the `address` key is missing from `--args`.
- Exit code 3: the anonymous token's limit; tell the user to run `vike-data login` (400 a day), do not retry.

## See also

- `vike-wallet-balances` (every holding on four chains, no cost basis), `vike-wallet-pnl-history` (a daily net-flow series, not this PnL)
- `vike-wallet-discover` (wallets ranked by PnL), `vike-hl-trader-profile` for Hyperliquid perp PnL
