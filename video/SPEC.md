# Sideline pitch video: brief, decisions, storyboard

## Product brief
Sideline is game-day mode for prediction markets on Solana (answering Solana's Request for Startups item "Game-day mode"). Paste any Solana wallet: every open Polymarket position (held via Jupiter on Solana) is synced to its live game; every price swing is pinned to the play that caused it and explained in dollars; Kalshi and the ESPN win model give a second and third opinion; one tap builds a real unsigned exit transaction through Jupiter that the owner signs. Live at https://sideline-smoky.vercel.app.

Audience: hackathon judges (Solana Perps & Prediction Markets hackathon). The submission page calls the pitch video (max 3 min) the most important element and asks it to cover team, problem, user and vision.

## Decisions
| Need | Decision |
|---|---|
| Length | 2:13, under the 3 min cap |
| Voice | No voiceover (zero budget); every beat carries an on-screen caption at ≥46 px |
| Honesty | Only real data: Coventry v Ipswich (Polymarket via Jupiter + Kalshi minute prices, ESPN plays), a real public wallet holding live positions, a real exit transaction built on mainnet (unsigned), a screencast of the real app replaying Packers at Rams. "$100 at kickoff" is the same hypothetical framing the live site uses. No invented users, logos or numbers. Claude is not claimed on screen (the explanation line shown in the capture is the deterministic fallback). |
| Look | Product tokens from src/app/globals.css: bg #0b0d10, panel #10141a, line #252d38, ink #eef1f4, mute #a7b0bb, up #31e3a0, down #ff5468, amber #ffb547, sky #6cb6ff. Instrument Serif headlines, Inter Tight UI/captions, JetBrains Mono numbers. Seismograph chart grammar from the landing hero. |
| Motion voice | Confident fintech with sports energy: entrances bezier(0.16,1,0.3,1) ~14-22f, camera bezier(0.33,0,0.15,1), no handheld shake; screen-level punch only on the cold-open quake. |
| Music | bgm-tech-house (123 BPM); shot boundaries on the beat grid; with-BGM and no-BGM renders. |

## Feature → shot map (cards used)
| Feature | Shot | Grammar |
|---|---|---|
| Hook: a price jump with no explanation | S01 cold open | chart-live-moves (oscilloscope) + one quake slam |
| Problem | S02 three cards | paper-title-card, dark re-skin |
| Brand | S03 | brand-ink-open (logo draw, letterpress wordmark, typed kicker, 1s+ hold) |
| Swing pinned to play, in dollars | S04 seismograph | chart-live-moves + play card |
| Kalshi cross-check | S04 tail | second line draws over the same chart |
| Proof it's real | bridge card + S05 replay screencast | ClipCard-style framed footage, one cut |
| Paste any wallet | S06 | PageCam push on real capture |
| One-tap exit | S07 | real exit panel before→building→ready, cursor tap, single highlight ring |
| Why Solana, RFS, team | S08 three cards | paper-title-card |
| Sign-off | S09 | lockup + URL hold |

## Storyboard (30 fps)
| # | Frames | Shot | Key motion / caption |
|---|---|---|---|
| S01 | 0-249 | Cold open | noisy ticker draws; quake at 132 (41¢→62¢, green flash, punch); "Coventry: 41¢ → 62¢" / "Do you know why?" |
| S02 | 249-688 | Problem | "Your bet lives in a tab. The game lives on another screen." / "The price jumps. Nothing tells you why." / "By the time you find the exit, the moment is gone." |
| S03 | 688-864 | Brand | Sideline wordmark, kicker "GAME-DAY MODE FOR PREDICTION MARKETS · ON SOLANA" |
| S04 | 864-1566 | Seismograph | 42' goal +$50.60, 88' goal +$31.33, value card $100→$240.84; Kalshi 39¢→60¢; captions: pinned to the play / in dollars / cross-checked on Kalshi |
| bridge | 1566-1654 | Card | "This is the real app, replaying a real game." |
| S05 | 1654-2327 | Replay footage | captions: real prices, real plays / each play stops the clock / three opinions |
| S06 | 2327-2795 | Wallet | push full → header → positions; captions: paste any wallet / P&L and live games / synced to its game |
| S07 | 2795-3292 | Exit | tap, building, "Real exit transaction ready" (744 bytes, unsigned); steps Tap/Read/Sign |
| S08 | 3292-3760 | Vision | Solana via Jupiter / Request for Startups / Built by Ashwin Goyal, Mezo Buildathon winner |
| S09 | 3760-3985 | Outro | lockup, tagline, URL |
