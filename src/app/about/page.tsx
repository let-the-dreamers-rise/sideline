import Link from "next/link";
import { Nav, Footer } from "@/components/Chrome";

const steps = [
  ["Read the wallet", "Jupiter's Prediction API returns every open position for any Solana wallet: market, side, contracts, cost, mark and sell price. No login and no export, because the positions live on Solana."],
  ["Find the game", "Each position's event is matched to the live game on ESPN by league, kickoff time and team names, and to the same game on Kalshi by its ticker."],
  ["Tie price moves to plays", "Every ESPN play carries a wallclock timestamp. Sideline compares the outcome's price 30 seconds before each play with 90 seconds after, favours scoring plays, turnovers and plays where the ESPN model moved, and keeps the play that explains each swing."],
  ["Explain it", "Each swing becomes one sentence about your money: what happened, how far each position moved, and the net dollars. Claude writes it where the AI Gateway is switched on; otherwise Sideline writes it from the same numbers. It explains; it never recommends a trade."],
  ["Three opinions", "Jupiter's price is what you can exit at. Kalshi's price for the same team and the ESPN model's win probability are independent checks. When they disagree by 2¢ or more, Sideline says so."],
  ["Exit in one tap", "Exit builds the real sell transaction on Jupiter for that exact position. Your wallet signs it; Sideline submits it. Nothing moves without your signature."],
];

export default function About() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 sm:px-6">
      <Nav />
      <h1 className="display mt-6 text-4xl">How Sideline works</h1>
      <p className="mt-3 text-[17px] leading-relaxed text-ink/80">
        The Solana Foundation asked for it in its Request for Startups: &ldquo;a live game-day experience around the positions a fan already holds.&rdquo; This is that, on real money and real games.
      </p>
      <ol className="mt-10 space-y-6">
        {steps.map(([h, b], i) => (
          <li key={h} className="flex gap-4">
            <span className="display grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber text-bg">{i + 1}</span>
            <div>
              <div className="text-lg font-semibold">{h}</div>
              <p className="mt-1 leading-relaxed text-ink/75">{b}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-12 rounded-xl border border-line bg-panel p-5 text-[14px] leading-relaxed text-ink/80">
        <b>Why Solana.</b> Polymarket&apos;s sports liquidity reaches Solana through Jupiter, so a fan&apos;s positions are public accounts any app can read in one call and close with one signature. That is what makes a neutral game-day screen possible: no venue login, no scraping, and the exit is a transaction, not a link.
      </div>
      <Link href="/" className="mt-8 inline-block rounded-xl bg-amber px-5 py-3 font-bold text-bg">Open Sideline</Link>
      <Footer />
    </main>
  );
}
