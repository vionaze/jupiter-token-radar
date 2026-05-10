# Jupiter Token Radar

Jupiter Token Radar is a small Frontier hackathon experiment built around the Jupiter Developer Platform.

The app gives a quick sanity check for Solana tokens:

- search token candidates with Jupiter Tokens V2
- fetch live USD price and liquidity with Price V3
- run a quote-to-USDC check through the Swap quote endpoint
- label the token as `Liquid`, `Watch`, or `Thin` based on liquidity, holder count, and route availability

Live app: https://vionaze.github.io/jupiter-token-radar/

## Why this exists

Most token dashboards show plenty of numbers. The missing piece is a fast pre-trade checklist that answers a simpler question: can Jupiter identify this token, price it, and route it right now?

This project is intentionally small. The main submission value is the build log and DX report in [`docs/DX-REPORT.md`](docs/DX-REPORT.md), because the bounty asks for specific feedback on Jupiter Developer Platform onboarding, APIs, and AI tooling.

## APIs used

- `GET https://lite-api.jup.ag/tokens/v2/search?query=...`
- `GET https://lite-api.jup.ag/price/v3?ids=...`
- `GET https://lite-api.jup.ag/swap/v1/quote?...`

## Run locally

No build step is required.

```bash
npm test
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Notes

- This is not trading advice.
- Public lite endpoints are used so the demo can run without secrets.
- The app does not request wallet access and never creates transactions.
