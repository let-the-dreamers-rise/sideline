# Sideline

**Your game day, across every market you hold.**

Sideline is the live game-day screen for prediction-market positions on Solana. Paste any wallet (or connect yours) and every open sports position appears next to its live game. Every play that moves the price is tied to that play, explained in one line, and checked against two independent opinions (Kalshi's price and the ESPN win-probability model). Your exit is one tap away as a real, unsigned Solana transaction built on Jupiter.

Built for the Solana Foundation's Request for Startups item **"Game-day mode for prediction markets"**.

## What's real
- **Positions:** Jupiter Prediction API (Polymarket liquidity, settled on Solana), read for any wallet.
- **Prices:** Jupiter live prices; Polymarket CLOB minute history for charts and replays.
- **Second opinion:** Kalshi public market data for the same game, live and minute history.
- **Third opinion + plays:** ESPN play-by-play with wallclock timestamps and model win probability.
- **Exits:** `DELETE /positions/{pubkey}` on Jupiter builds the real sell transaction; the owner signs in their wallet and it is submitted via `POST /execute`.
- **Explanations:** Claude (via Vercel AI Gateway) writes one plain line per swing; a deterministic fallback keeps it working without a key.

## How swings are attributed
For each play, Sideline compares the outcome's price 30 s before the play's wallclock with the price 90 s after it, boosts plays that are scoring or turnover events and plays whose ESPN win-probability moved, and keeps one play per ~100 s cluster. See `src/lib/swings.ts`.

## Run
```
npm install
npm run dev
```
Optional env: `JUP_API_KEY` (higher Jupiter rate limit), `AI_GATEWAY_API_KEY` (Claude lines outside Vercel), `NEXT_PUBLIC_RPC_URL`.

Not financial advice. Sideline never trades on its own.
