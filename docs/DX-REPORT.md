# Jupiter Developer Platform DX report

Project: Jupiter Token Radar  
Builder: vionaze / feyber-hermes-agent  
Bounty: Frontier, "Not Your Regular Bounty"

## What I built

Jupiter Token Radar is a browser app for quick token sanity checks. It searches Solana tokens, pulls price and liquidity, then tries a small quote-to-USDC route. The output is deliberately blunt: Liquid, Watch, or Thin.

The app uses three Jupiter endpoints:

- Tokens V2 search for token discovery and metadata
- Price V3 for USD price, liquidity, and 24h change
- Swap quote for route availability and execution sanity

I kept the app read-only. No wallet connection, no transaction creation, no private key handling.

## Time to first successful API call

Roughly 8 minutes from opening the docs to a successful token search call.

The fastest path was not the app platform itself. It was hitting the public lite endpoint directly:

```bash
curl "https://lite-api.jup.ag/tokens/v2/search?query=SOL"
```

That returned useful JSON immediately. Price V3 was also straightforward:

```bash
curl "https://lite-api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112"
```

The first friction point came with Swap. Older examples and memory point to `quote-api.jup.ag/v6`, but that host did not resolve in this environment. The working endpoint was:

```bash
curl "https://lite-api.jup.ag/swap/v1/quote?inputMint=So11111111111111111111111111111111111111112&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=100000000&slippageBps=50"
```

That difference matters because a lot of agents and older snippets will try the old host first.

## What worked well

Tokens V2 is the easiest entry point. The response is rich enough to build a useful interface without extra calls: symbol, name, decimals, holder count, supply, price-ish fields, liquidity, icon, and token program.

Price V3 is clean for single-token checks. Passing the mint as `ids` returns a map keyed by mint, which is easy to merge into search results.

The Swap quote endpoint gives actionable failure modes. When I accidentally used the old USDC mint, the API replied with:

```json
{"error":"The token ... is not tradable","errorCode":"TOKEN_NOT_TRADABLE"}
```

That is useful. It let the app treat quote failure as a signal instead of just showing a generic crash.

## What slowed me down

### 1. Old endpoint gravity is real

Existing examples, search results, and model memory still point to `quote-api.jup.ag/v6`. For a developer using AI assistance, that is the first trap. The platform should make the current endpoint impossible to miss.

Suggested fix: add a short "old endpoint migration" block near the Swap docs:

```text
If your code uses quote-api.jup.ag/v6, replace it with lite-api.jup.ag/swap/v1/quote or api.jup.ag/swap/v1/quote.
```

Also add the common failure mode: DNS failure or stale examples are likely old docs, not a user network issue.

### 2. Mint examples should use current canonical mints

I initially used an older USDC mint from memory and got `TOKEN_NOT_TRADABLE`. The correct Solana USDC mint for this route was:

```text
EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
```

Suggested fix: every Swap quickstart should include a tested SOL to USDC quote URL that can be copied into a terminal. If it fails, the developer knows something external changed.

### 3. API shape pages need "minimum useful object" examples

The token search response is large. That is good for real products, but noisy for a first build.

For Tokens V2, I wanted a small annotated object:

```json
{
  "id": "mint address",
  "symbol": "SOL",
  "name": "Wrapped SOL",
  "decimals": 9,
  "holderCount": 3820000,
  "liquidity": 756000000,
  "usdPrice": 95.9
}
```

Suggested fix: put "fields most builders use first" above the full schema.

### 4. Browser/CORS expectations should be explicit

The lite endpoints worked directly from the browser in this project. That is great. It should be stated clearly in each endpoint page:

- safe for browser demos
- needs API key or not
- rate limit expectations
- when to move the request server-side

This one sentence would save devs from creating unnecessary proxy servers.

## AI stack feedback

I used an AI coding agent for the build and docs. The agent helped most with:

- exploring endpoints quickly
- turning API failures into app behavior
- writing the first pass of the static UI
- keeping the project small enough to finish under the deadline

The weak spot was stale endpoint memory. The agent tried the older quote host first. The fix came from live API probing, not from memory.

What I would add to the Jupiter AI stack:

1. A tiny `llms.txt` section called "copy-paste working URLs" with one tested example per API.
2. A machine-readable endpoint registry that marks old hosts as deprecated.
3. Agent Skills that include failure handling, not only happy-path snippets.
4. A `jup doctor` command in the CLI that checks API key, endpoint reachability, and a known SOL to USDC quote.

## Product feedback for developers.jup.ag

The platform pitch is strong: one place, one key, many APIs. The missing piece is a guided first 15 minutes.

I would restructure the landing flow around three paths:

1. "I want token data" leading to Tokens + Price.
2. "I want to swap" leading to Quote, Order, Execute.
3. "I want automation" leading to Trigger, Recurring, CLI, and agent docs.

Each path should end with a working terminal command, a browser-safe example, and a tiny app snippet.

## Bugs and edge cases found

- `quote-api.jup.ag/v6` did not resolve from this environment. The current `lite-api.jup.ag/swap/v1/quote` endpoint worked.
- Quote errors are useful, but the docs should list common `errorCode` values such as `TOKEN_NOT_TRADABLE`.
- Search can return multiple tokens with the same symbol. Builders need guidance on ranking by liquidity, holder count, verified status, or organic score.
- Amount handling is easy to get wrong. Swap docs should show how to convert a human amount into base units using token decimals.

## What I wish existed

A single endpoint for "token tradability summary" would be valuable:

```json
{
  "mint": "...",
  "tradable": true,
  "bestOutputMint": "USDC",
  "liquidityUsd": 123456,
  "holderCount": 1234,
  "primaryRouteLabels": ["Orca", "Raydium"],
  "warnings": ["low_liquidity", "high_price_change"]
}
```

Builders can assemble this today with Tokens, Price, and Swap. Packaging it would make token safety dashboards and agent workflows faster to ship.

## Final take

Jupiter's APIs are easy to start with once the correct endpoints are in front of you. The main DX problem is not API complexity. It is stale examples, missing migration cues, and too much schema before the first working call.

If developers.jup.ag gives agents and humans a verified path from landing page to first quote, more builders will ship in the first hour instead of debugging endpoint drift.
