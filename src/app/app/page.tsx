"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { LEAGUE_NAME, cents, kickoff, usd } from "@/lib/fmt";
import GameBoard from "@/components/GameBoard";
import { Nav, Footer } from "@/components/Chrome";

type SlateGame = { eventId: string; title: string; league: string; beginAt: number; isLive: boolean; volumeUsd: number; outcomes: { label: string; price?: number; logo?: string }[] };
type Replay = { eventId: string; title: string; league: string; volume: number; date: string };

export default function Home() {
  const router = useRouter();
  const { publicKey } = useWallet();
  const [addr, setAddr] = useState("");
  const [slate, setSlate] = useState<{ live: SlateGame[]; upcoming: SlateGame[] } | null>(null);
  const [replays, setReplays] = useState<Replay[]>([]);
  const [hero, setHero] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/slate").then((r) => r.json()).then(setSlate).catch(() => setSlate({ live: [], upcoming: [] }));
    fetch("/api/replays").then((r) => r.json()).then((j) => { setReplays(j.games ?? []); }).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (hero) return;
    const live = slate?.live?.find((g) => ["nfl", "nba", "epl", "cfb", "nhl", "lal", "ucl"].includes(g.league));
    if (live) setHero(live.eventId);
    else if (replays.length) setHero((replays.find((r) => r.league === "nfl") ?? replays[0]).eventId);
  }, [slate, replays, hero]);
  useEffect(() => { if (publicKey) router.push(`/w/${publicKey.toBase58()}`); }, [publicKey, router]);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <Nav />

      <section className="pt-10 sm:pt-16">
        <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-amber">Game-day mode for prediction markets · on Solana</p>
        <h1 className="display mt-3 max-w-4xl text-4xl leading-[1.02] sm:text-6xl">
          Every play moves your money.<br /><span className="text-mute">Now you can see it.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-ink/80">
          Sideline is the live screen for the predictions you hold. Your positions sync to the game, every swing is tied to the play that caused it and explained in one line, Kalshi and the ESPN model give you a second and third opinion, and your exit is one tap away as a real Solana transaction.
        </p>
        <form className="mt-7 flex max-w-2xl flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (addr.trim()) router.push(`/w/${addr.trim()}`); }}>
          <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Paste any Solana wallet to see its game day"
            className="h-12 w-full shrink-0 rounded-xl border border-line bg-panel/80 px-4 backdrop-blur transition-colors hover:border-dim sm:w-auto sm:flex-1 text-[15px] placeholder:text-dim focus:border-amber" />
          <button className="press h-12 rounded-xl bg-gradient-to-b from-[#ffc56b] to-[#ffad33] px-6 font-bold text-bg shadow-[0_10px_30px_-12px_rgba(255,181,71,.7)]">Open game day</button>
        </form>
        <div className="mt-3 flex items-center gap-3 text-[13px] text-mute">
          <span>or</span><WalletMultiButton />
          <Link href="/w/demo" className="underline decoration-dim underline-offset-4 hover:text-ink">try a live wallet</Link>
        </div>
      </section>

      <section className="mt-14">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="display text-2xl">{slate?.live?.length ? "Live right now" : "Watch a real game replay"}</h2>
          <span className="text-[12px] text-dim">real prices · real plays · nothing simulated</span>
        </div>
        {hero ? <GameBoard eventId={hero} /> : <div className="skeleton h-80 rounded-2xl border border-line" />}
      </section>

      {!!slate?.live?.length && (
        <Strip title="Live on Jupiter" games={slate.live} onPick={setHero} live />
      )}

      {replays.length > 0 && (
        <section className="mt-12">
          <h2 className="display text-xl">Replay last week&apos;s biggest games</h2>
          <p className="mt-1 text-sm text-mute">Pick a side, press play, and watch what each play would have done to your money.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {replays.map((r) => (
              <Link key={r.eventId} href={`/g/${r.eventId}`} className="group glass-card spot press rounded-2xl p-4 hover:border-amber/50">
                <div className="text-[11px] uppercase tracking-wider text-mute">{LEAGUE_NAME[r.league] ?? r.league} · {r.date}</div>
                <div className="mt-1 font-semibold group-hover:text-amber">{r.title}</div>
                <div className="mt-2 text-[12px] text-dim num">{usd(r.volume)} traded</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!!slate?.upcoming?.length && <Strip title="Coming up" games={slate.upcoming} />}

      <section className="mt-16 grid gap-4 sm:grid-cols-3">
        {[
          ["Why it exists", "Sports are most of prediction-market volume, and most bets are placed while the game is on. Yet your positions sit in tabs that don't know the game exists."],
          ["Why Solana", "Polymarket liquidity settles on Solana through Jupiter, so any wallet's positions are public, readable in one call, and exitable with one signature. No account, no export."],
          ["What Sideline never does", "It never trades for you. It explains, compares and builds the transaction. You sign. Read-only for any wallet you paste."],
        ].map(([h, b]) => (
          <div key={h} className="glass-card spot rounded-2xl p-5">
            <div className="text-[11px] uppercase tracking-wider text-amber">{h}</div>
            <p className="mt-2 text-[14px] leading-relaxed text-ink/85">{b}</p>
          </div>
        ))}
      </section>
      <Footer />
    </main>
  );
}

function Strip({ title, games, onPick, live }: { title: string; games: SlateGame[]; onPick?: (id: string) => void; live?: boolean }) {
  return (
    <section className="mt-12">
      <h2 className="display text-xl">{title}</h2>
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {games.map((g) => {
          const inner = (
            <>
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-mute">
                <span>{LEAGUE_NAME[g.league] ?? g.league}</span>
                {live ? <span className="flex items-center gap-1 text-down"><span className="live-dot h-1.5 w-1.5 rounded-full bg-down" />live</span> : <span>{kickoff(g.beginAt)}</span>}
              </div>
              <div className="mt-1.5 line-clamp-1 font-semibold">{g.title}</div>
              <div className="mt-2 flex gap-2">
                {g.outcomes.slice(0, 3).map((o) => (
                  <span key={o.label} className="rounded-md bg-panel2 px-2 py-1 text-[12px] num"><span className="text-mute">{o.label.split(" ").at(-1)}</span> {cents(o.price)}</span>
                ))}
              </div>
            </>
          );
          return onPick ? (
            <button key={g.eventId} onClick={() => { onPick(g.eventId); window.scrollTo({ top: 380, behavior: "smooth" }); }} className="glass-card spot press w-64 shrink-0 rounded-2xl p-3 text-left hover:border-amber/50">{inner}</button>
          ) : (
            <Link key={g.eventId} href={`/g/${g.eventId}`} className="glass-card spot press w-64 shrink-0 rounded-2xl p-3 hover:border-amber/50">{inner}</Link>
          );
        })}
      </div>
    </section>
  );
}

