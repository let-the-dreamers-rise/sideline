# Sideline

**Every play moves your money. Now you can see it.**

Sideline is game-day mode for prediction markets on Solana. Paste any wallet (or connect yours) and every open position appears next to its live game. Every play that moves the price is pinned to that play, explained in one line in dollars on the position you hold, and checked against two independent opinions: Kalshi's price for the same game and the ESPN win-probability model. Your exit is one tap away as a real Solana transaction built by Jupiter, which you sign in your own wallet.

Built for the Solana Request for Startups item **"Game-day mode for prediction markets"**, for the Solana Perps & Prediction Markets hackathon (Dec 2026).

- **Live app:** https://sideline-smoky.vercel.app (landing) · https://sideline-smoky.vercel.app/app (replays and the wallet screen) · https://sideline-smoky.vercel.app/w/demo (a real wallet holding live positions right now)
- **Pitch video (2:32) and technical walkthrough:** linked on the submission page; source in [`video/`](video)

## For judges: how Sideline meets the criteria
Main track ("could this be a real product people will actually use?"):

| Criterion | Where to see it |
|---|---|
| **A real user and a real problem** | Fans who hold prediction-market positions during live games. The price moves on every play, and they have no single place that ties the move to the play, says what it did to their money, and gets them out. This is the Solana Request for Startups item "Game-day mode for prediction markets" (Kyle Samani): "one place to track bets, follow the games, and discover related markets". |
| **A working end-to-end demo** | Open https://sideline-smoky.vercel.app/w/demo with no wallet and no sign-up. You see a real mainnet wallet's positions next to their live games, each swing pinned to its play, and a real Jupiter exit built and checked before signing. Finished games can be replayed at https://sideline-smoky.vercel.app/app. |
| **Why it belongs on Solana** | Positions are public Solana accounts, read in one call and streamed live through `programSubscribe` (`/api/stream/[addr]`), as the RFS asks ("RPC subscriptions for position updates"). The exit is one Solana transaction signed in the holder's own wallet, and it is also a Solana Action (Blink) any wallet can open. It uses existing trading and resolution through Jupiter Prediction, as the RFS says to ("integrate an existing market's trading and resolution APIs first"). |
| **Quality of execution** | A full app with 8 pages. Every exit passes a 7-check pre-sign verifier, including a mainnet dry run. There are 38 tests, including property tests over 2,000 random games and verifier fuzzing, and CI runs on every push. |

RFS risks, addressed: **sports data licensing**: plays come from a public feed and are shown only as context for a user's own position; a licensed feed is the production step. **Eligibility and jurisdiction**: trading goes through Jupiter, which applies its own region rules; Sideline never takes custody or routes orders.

## What you can do with it today
| | What happens | Source |
|---|---|---|
| Paste any wallet | Every open position, grouped by game, with live value and P&L | Jupiter Prediction API (Polymarket liquidity on Solana) |
| Watch a game | The price line with a needle at "now" and a quake bar at every play that moved it | Jupiter live prices, Polymarket CLOB minute history, ESPN play-by-play wallclocks |
| Understand a swing | One line: which play, how far the price moved, what it did to your position in dollars | Deterministic line from the same numbers; Claude via Vercel AI Gateway when gateway credit is enabled (`GET /api/explain` reports which) |
| Check it isn't noise | Kalshi's price for the same game and the ESPN model, side by side with Jupiter | Kalshi public market data, ESPN win probability |
| Exit | One tap builds the real unsigned sell transaction; the owner signs it in their wallet | Jupiter `DELETE /positions/{pubkey}`, then `POST /execute` |
| Exit from any wallet | A Solana Action (Blink) for the exit: open it in any Actions-aware wallet or on dial.to and sign, checks included | `GET/POST /api/actions/exit`, `/actions.json` |
| Phone alert with Sideline closed | A server keeper checks live bids every minute against your exit rules and pushes to your phone when one fires | Postgres `pg_cron` → `/api/keeper/tick` → Web Push |
| Replay | Any finished game, minute by minute, with "what if you held $100 at kickoff" | Same data, recorded |

Sideline never holds keys and never trades on its own. For a wallet you paste, it is read-only.

## The problem, and who has it
Sports are the largest share of prediction-market volume, and most of it is traded while the game is on. Yet a position on Polymarket or Kalshi sits in a tab that does not know the game exists: the price twitches, and the holder has to work out which play did it, whether the move is real, and how to get out, all within the minute before the price moves again. Sideline is the Solana Request for Startups item "Game-day mode for prediction markets", built end to end on mainnet data.

## Why it has to be Solana
Polymarket liquidity is reachable on Solana through Jupiter, so any wallet's positions are public accounts that can be read in one call and streamed live (`/api/stream/[addr]` relays `programSubscribe` on Jupiter's prediction program). Exiting is one transaction signed in the holder's own wallet. No account, no export, no custody.

## Trust model: checked before you sign
Sideline never signs and never holds keys. When you tap Exit, Jupiter builds an unsigned sell transaction, and Sideline refuses to enable the Sign button until the raw bytes pass every check in [`src/lib/verify.ts`](src/lib/verify.ts):

| Check | Why |
|---|---|
| Your wallet is the fee payer | nobody else's account is debited |
| Only your signature is missing | Jupiter's co-signature is already present; nothing waits on a third party |
| Only Jupiter Prediction, Compute Budget and Associated Token Account are called | no hidden transfer or unknown program |
| The transaction references this exact position account | it sells what you meant to sell |
| Priority fee is capped | no surprise SOL cost |
| The blockhash is the fresh one Jupiter returned | not a replayed transaction |
| A dry run on Solana mainnet passes (`/api/simulate`, no signature, nothing sent) | Jupiter's program accepts it right now |

`test/verify.test.ts` runs these checks on a real exit transaction captured from Jupiter for a public mainnet wallet (`test/fixtures/exit-tx.json`), then tampers with it (wrong owner, wrong position, stale blockhash, unknown program, missing co-signature) and asserts each one is refused.

## Exit from any wallet: a Blink
Every exit is also a Solana Action ([`src/app/api/actions/exit/route.ts`](src/app/api/actions/exit/route.ts), discoverable through [`/actions.json`](https://sideline-smoky.vercel.app/actions.json)). `GET` describes the position and its live exit value; `POST {account}` only answers the position's owner, asks Jupiter for the exit, runs the same six byte-level checks and a mainnet dry run, and returns the transaction only if all pass. Anything that fails is refused with the reason, never handed to the wallet. The alerts inbox and every fired rule carry the link, so a holder away from Sideline can exit from Phantom, Backpack or dial.to.

## The keeper: rules that run while you are away
Exit rules used to need the tab open. Now a holder can tap "Alert this device" (Settings): the browser's Web Push subscription, the wallet address and its rule codes are stored in Postgres ([`supabase/keeper.sql`](supabase/keeper.sql)). `pg_cron` calls [`/api/keeper/tick`](src/app/api/keeper/tick/route.ts) every minute; the tick reads each wallet's live positions from Jupiter, advances each rule one step on the current bid with the pure state machine in [`src/lib/keeper.ts`](src/lib/keeper.ts) (stop-loss arms above its floor; bail-out looks at the last 3 minutes of bids; each rule fires once), and pushes the alert. The tap opens the game with the exit ready to check and sign. The keeper never holds a key: a Jupiter exit is co-signed on a recent blockhash, so a pre-signed stop order is not possible, and Sideline does not pretend otherwise. `GET /api/keeper` shows when it last ran. Opt-in, one tap to remove.

Live since Dec 8, 2026: the cron job calls the tick every minute on production, and a test alert reached a locked Android phone (Chrome) with Sideline closed:

<img src="docs/keeper-push-android.jpg" alt="Sideline alert on a locked Android phone" width="520">

## Exit rules, backtested
Pick a rule for the side you hold: a stop-loss, a bail-out when one play costs you N¢, or a take-profit. One pure engine ([`src/lib/rules.ts`](src/lib/rules.ts)) runs it three ways: live (alert plus a ready-to-sign exit), in replay (where it would have fired, and rule versus holding in dollars), and in [`/api/backtest`](https://sideline-smoky.vercel.app/api/backtest) over the last finished games, with 30 s reaction time and 1¢ slippage priced in. The honest result on the current sample: stop-losses lost money because underdogs came back, the 12¢ bail-out was roughly break-even, and an 80¢ take-profit came out ahead.

## How swings are attributed
For each play, Sideline compares the outcome's price 30 s before the play's wallclock with the price 90 s after it, boosts scoring and turnover plays and plays whose ESPN win probability moved, and keeps one play per ~100 s cluster. See `src/lib/swings.ts`.

## Architecture
```
 ESPN plays ─┐                                   ┌─> Game room (chart, swings, exit rule, exit panel)
 Polymarket  ├─> swings.ts (attribution) ─> rules.ts (one engine) ─┼─> Backtest lab (/api/backtest)
 minute hist ┘                                   └─> Replay
 Jupiter positions ─> /api/wallet, /api/stream (programSubscribe) ─> Portfolio, Today, History
 Jupiter exit tx ─> verify.ts (6 byte checks) + mainnet simulate ─> Sign in wallet | Blink (/api/actions/exit)
 pg_cron (every min) ─> /api/keeper/tick ─> keeper.ts step ─> Web Push ─> phone ─> game room exit
```
- `src/app/(app)` the app: Today, Portfolio, game room (`/g/[id]`), Alerts, Exit rules, History, Backtest lab, Settings. Landing at `/`.
- API routes: `/api/wallet`, `/api/game`, `/api/exit`, `/api/simulate`, `/api/execute`, `/api/backtest`, `/api/stream`, `/api/explain`, `/api/replays`, `/api/slate`, `/api/history`, `/api/actions/exit`, `/api/keeper/*`.
- `src/lib` data adapters: `jup.ts` (positions, prices, exit build), `kalshi.ts`, `espn.ts`, `poly.ts` (minute history), `swings.ts` (attribution), `rules.ts` (exit rules), `keeper.ts` (server rule state machine), `verify.ts` (pre-sign checks), `actions.ts` (Solana Actions), `store.ts` (local-first app state).
- `src/components` the game board, price chart, exit panel and the landing site (`site/`).
- `video/` the pitch video, built in Remotion from real captures of the running app (see below).

## Run and test
```
npm install
npm run dev        # http://localhost:3000
npm test           # 38 tests: tx verifier on a real Jupiter exit + fuzzing, property tests over
                   # 2,000 random games (rule engine, attribution), keeper state machine
npm run typecheck
```
CI (`.github/workflows/ci.yml`) runs typecheck, tests and a production build on every push.
The property tests ([`test/invariants.test.ts`](test/invariants.test.ts)) check what the product promises on seeded random games: a rule never fires outside its window, fires at the first moment its condition is really met, a stop-loss never fires before it was armed, holding NO equals holding YES on the mirrored market, the exit is priced 30 s later minus slippage, and the server keeper agrees with the replay engine. They found one real bug: a NO holder's 93¢ take-profit did not fire at a 7¢ YES price because `1 - 0.07` is `0.92999…` in floating point (fixed in `rules.ts`, with a regression test).
Keeper env (optional): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `KEEPER_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`; schema and cron in `supabase/keeper.sql`.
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

## What is real and what is not
- Real: every position, price, play and Kalshi quote is read live from mainnet APIs; exits are real transactions built by Jupiter and dry-run on mainnet.
- Not yet: Sideline has not sent an exit for a wallet it controls (zero-spend build), so the Sign path is exercised by the owner of the wallet you paste. The Claude explanation line needs Vercel AI Gateway credit; without it the same sentence is written deterministically from the numbers, and `GET /api/explain` says which.
- The keeper checks once a minute (pg_cron's finest schedule) on the live bid, so a bail-out rule sees "a fast fall" rather than the exact play; the play-exact version runs in the open app and in replay. On iPhone, web push needs Sideline added to the Home Screen.

Not financial advice.
