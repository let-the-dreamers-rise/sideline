# Sideline

**Every play moves your money. Now you can see it.**

Sideline is game-day mode for prediction markets on Solana. Paste any wallet (or connect yours) and every open position appears next to its live game. Every play that moves the price is pinned to that play, explained in one line in dollars on the position you hold, and checked against two independent opinions: Kalshi's price for the same game and the ESPN win-probability model. Your exit is one tap away as a real Solana transaction built by Jupiter, which you sign in your own wallet.

Built for the Solana Request for Startups item **"Game-day mode for prediction markets"**, for the Solana Perps & Prediction Markets hackathon (Dec 2026).

- **Live app:** https://sideline-smoky.vercel.app (landing) · https://sideline-smoky.vercel.app/app (replays and the wallet screen) · https://sideline-smoky.vercel.app/w/demo (a real wallet holding live positions right now)
- **Pitch video:** see the submission page (source for the video is in [`video/`](video))

## What you can do with it today
| | What happens | Source |
|---|---|---|
| Paste any wallet | Every open position, grouped by game, with live value and P&L | Jupiter Prediction API (Polymarket liquidity on Solana) |
| Watch a game | The price line with a needle at "now" and a quake bar at every play that moved it | Jupiter live prices, Polymarket CLOB minute history, ESPN play-by-play wallclocks |
| Understand a swing | One line: which play, how far the price moved, what it did to your position in dollars | Deterministic line from the same numbers; Claude via Vercel AI Gateway when gateway credit is enabled (`GET /api/explain` reports which) |
| Check it isn't noise | Kalshi's price for the same game and the ESPN model, side by side with Jupiter | Kalshi public market data, ESPN win probability |
| Exit | One tap builds the real unsigned sell transaction; the owner signs it in their wallet | Jupiter `DELETE /positions/{pubkey}`, then `POST /execute` |
| Replay | Any finished game, minute by minute, with "what if you held $100 at kickoff" | Same data, recorded |

Sideline never holds keys and never trades on its own. For a wallet you paste, it is read-only.

## How swings are attributed
For each play, Sideline compares the outcome's price 30 s before the play's wallclock with the price 90 s after it, boosts scoring and turnover plays and plays whose ESPN win probability moved, and keeps one play per ~100 s cluster. See `src/lib/swings.ts`.

## Architecture
- `src/app` Next.js 15 app router: landing (`/`), app (`/app`), wallet screen (`/w/[addr]`), game page (`/g/[id]`) and API routes (`/api/wallet`, `/api/game`, `/api/exit`, `/api/execute`, `/api/explain`, `/api/replays`, `/api/slate`, `/api/demo-wallet`).
- `src/lib` data adapters: `jup.ts` (positions, prices, exit build), `kalshi.ts`, `espn.ts`, `poly.ts` (minute history), `swings.ts` (attribution), `explain.ts` (one-line explanations).
- `src/components` the game board, price chart, exit panel and the landing site (`site/`).
- `video/` the pitch video, built in Remotion from real captures of the running app (see below).

## Run
```
npm install
npm run dev
```
Optional env: `JUP_API_KEY` (higher Jupiter rate limit), `AI_GATEWAY_API_KEY` (Claude lines outside Vercel), `NEXT_PUBLIC_RPC_URL`.

Jupiter's prediction API is in beta and blocks some regions (including the US and South Korea). Prediction markets are not legal everywhere; trading goes through Jupiter, which applies its own eligibility rules.

## The pitch video
`video/` is a Remotion project. `video/capture/` holds the Playwright scripts that captured the real app (the wallet screen, a real exit transaction built on mainnet, and a screencast of a replay). The chart scenes are drawn from the same recorded game data the landing page uses (`src/data/hero.json`).
```
cd video && npm install
npx remotion render src/index.ts SidelinePitch out/promo.mp4
npx remotion render src/index.ts SidelinePitch out/promo-nobgm.mp4 --props='{"bgm":false}'
```
Music and sound effects come from the free-for-commercial-use library bundled with the video-shotcraft toolkit.

Not financial advice.
