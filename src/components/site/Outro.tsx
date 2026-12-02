"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { animate, motion, useInView, useScroll, useTransform } from "motion/react";
import GameBoard from "@/components/GameBoard";
import { Reveal, useReduce } from "./Motion";
import { GAME, stepPath } from "./trace";

type Replay = { eventId: string; title: string; league: string; date: string };

export function Toy() {
  const [games, setGames] = useState<Replay[]>([{ eventId: GAME.eventId, title: `${GAME.away} at ${GAME.home}`, league: "epl", date: GAME.date }]);
  const [sel, setSel] = useState(GAME.eventId);
  useEffect(() => {
    fetch("/api/replays").then((r) => r.json()).then((j) => setGames((g) => [...g, ...((j.games ?? []) as Replay[]).filter((x) => x.eventId !== GAME.eventId).slice(0, 4)])).catch(() => undefined);
  }, []);
  return (
    <section id="replay" className="wrap scroll-mt-20 py-24 md:py-32" aria-labelledby="replay-h">
      <p className="eyebrow">Try it</p>
      <Reveal as="h2" className="h2 mt-4 max-w-[16ch]" text={"Pick a side.\nPress play."} />
      <p className="lede mt-4 max-w-2xl">This is the product, not a mock-up, running on finished games with their real prices and plays. Choose a team and a stake, then watch every play that moved it stop the clock.</p>
      <div className="mt-8 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Choose a game">
        {games.map((g) => (
          <button key={g.eventId} role="tab" aria-selected={sel === g.eventId} onClick={() => setSel(g.eventId)}
            className={`shrink-0 rounded-xl border px-4 py-2.5 text-left text-[14px] transition-[border-color,background-color,transform] duration-300 hover:-translate-y-0.5 ${sel === g.eventId ? "border-[var(--needle)] bg-[var(--paper-2)]" : "border-[var(--rule)] hover:border-[var(--ink-3)]"}`}>
            <div className="font-semibold">{g.title}</div>
            <div className="mono text-[11px] text-[var(--ink-3)]">{g.league.toUpperCase()} · {g.date}</div>
          </button>
        ))}
      </div>
      <div className="mt-4"><GameBoard key={sel} eventId={sel} /></div>
    </section>
  );
}

function Count({ to, label, note }: { to: number | null; label: string; note: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduce = useReduce();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!seen || to == null) return;
    if (reduce) { setV(to); return; }
    const c = animate(0, to, { duration: 1.6, ease: [0.22, 1, 0.36, 1], onUpdate: (n) => setV(Math.round(n)) });
    return () => c.stop();
  }, [seen, to, reduce]);
  return (
    <div ref={ref} className="border-t border-[var(--rule)] pt-5">
      <div className="mono text-[clamp(44px,7vw,84px)] font-bold leading-none tabular-nums">{to == null ? "—" : v}</div>
      <div className="mt-3 text-[15px] font-semibold">{label}</div>
      <div className="mt-1 mono text-[11px] text-[var(--ink-3)]">{note}</div>
    </div>
  );
}

export function Stats() {
  const [s, setS] = useState<{ live: number; upcoming: number; markets: number } | null>(null);
  useEffect(() => {
    fetch("/api/slate").then((r) => r.json()).then((j) => {
      const all = [...(j.live ?? []), ...(j.upcoming ?? [])];
      setS({ live: (j.live ?? []).length, upcoming: (j.upcoming ?? []).length, markets: all.reduce((a: number, g: { outcomes: unknown[] }) => a + g.outcomes.length, 0) });
    }).catch(() => undefined);
  }, []);
  return (
    <section className="wrap py-24 md:py-32" aria-labelledby="stats-h">
      <p className="eyebrow">Right now, on Jupiter</p>
      <Reveal as="h2" className="h2 mt-4 max-w-[18ch]" text={"Counted live when\nyou opened this page."} />
      <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <Count to={s?.live ?? null} label="Games live now" note="sports events marked live in Jupiter's feed" />
        <Count to={s?.upcoming ?? null} label="Games coming up" note="on the upcoming slate, capped at the next 40" />
        <Count to={s?.markets ?? null} label="Moneyline markets" note="tracked across those games" />
        <Count to={7} label="Leagues covered" note="NFL, NBA, NHL, college football, Premier League, LaLiga, Champions League" />
      </div>
    </section>
  );
}

const FAQ = [
  ["What is Sideline?", "A live game-day screen for prediction-market positions on Solana. It shows what each play did to your money and why, compares prices across venues, and builds your exit."],
  ["Does Sideline hold my funds or trade for me?", "No. It reads public position data and builds unsigned transactions. Nothing moves unless you sign it in your own wallet, and Sideline never places a trade on its own."],
  ["Which positions does it read?", "Polymarket sports positions held on Solana through Jupiter's Prediction API. Paste any wallet to view it read-only, or connect Phantom, Solflare, Backpack or any Wallet Standard wallet."],
  ["Where do the prices and plays come from?", "Prices from Polymarket via Jupiter, a second price from Kalshi's public market data, and plays and win probability from ESPN. Every play carries a timestamp, which is how swings are tied to plays."],
  ["What does the AI do?", "Each swing gets one sentence about your money: what happened, how far each position moved and the dollar change. Claude writes it through the Vercel AI Gateway where that is switched on; otherwise Sideline writes it from the same numbers. It explains; it never recommends buying or selling."],
  ["Is it available where I live?", "Prediction markets are not legal everywhere. Trading goes through Jupiter, which enforces its own eligibility rules. Viewing a wallet or a replay works anywhere."],
];

export function Faq() {
  return (
    <section id="faq" className="wrap scroll-mt-20 py-24 md:py-32" aria-labelledby="faq-h">
      <p className="eyebrow">Questions</p>
      <Reveal as="h2" className="h2 mt-4" text="Straight answers." />
      <div className="mt-10 divide-y divide-[var(--rule)] border-y border-[var(--rule)]" data-stagger="">
        {FAQ.map(([q, a], i) => (
          <details key={q} style={{ ["--i" as string]: i }} className="group">
            <summary className="flex items-center justify-between gap-6 py-5 text-[17px] font-semibold transition-colors hover:text-[var(--needle)] md:text-xl">
              {q}<span className="faq-plus grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--rule)] mono text-lg">+</span>
            </summary>
            <div className="faq-body"><div className="overflow-hidden"><p className="max-w-3xl pb-6 text-[15px] leading-relaxed text-[var(--ink-2)]">{a}</p></div></div>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Closing() {
  const router = useRouter();
  const [addr, setAddr] = useState("");
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const draw = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section ref={ref} className="relative overflow-hidden py-28 md:py-40" aria-labelledby="cta-h">
      <svg viewBox="0 0 1200 200" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-1/2 h-40 w-full -translate-y-1/2 opacity-30 md:opacity-60" aria-hidden>
        <motion.path d="M0 120 H260 L270 112 H420 L430 126 H560 L570 60 L580 150 L590 100 H760 L770 92 H940 L950 40 H1200" fill="none" stroke="var(--needle)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" style={{ pathLength: draw }} />
      </svg>
      <div className="wrap relative text-center">
        <Reveal as="h2" className="h1 mx-auto max-w-[14ch]" text={"Your next game,\nwith the story."} />
        <form className="mx-auto mt-10 flex max-w-xl flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (addr.trim()) router.push(`/w/${addr.trim()}`); }}>
          <label htmlFor="cta-addr" className="sr-only">Solana wallet address</label>
          <input id="cta-addr" value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Paste a Solana wallet"
            className="h-12 flex-1 rounded-xl border border-[var(--rule)] bg-[var(--paper-2)] px-4 text-[15px] placeholder:text-[var(--ink-3)] transition-colors hover:border-[var(--ink-3)] focus:border-[var(--needle)]" />
          <button className="btn btn-primary justify-center">Open game day</button>
        </form>
        <p className="mt-4 text-[14px] text-[var(--ink-3)]">or <Link href="/w/demo" className="link">see a wallet holding live positions right now</Link></p>
      </div>
    </section>
  );
}

export function SiteFooter() {
  const { d } = useMemo(() => stepPath(GAME.series, 1200, 60, 4), []);
  return (
    <footer className="border-t border-[var(--rule)] pt-10">
      <div className="loop overflow-hidden">
        <svg viewBox="0 0 1200 60" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
          <path d={d} fill="none" stroke="var(--ink-3)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" className="drawn" strokeDasharray="2600" strokeDashoffset="2600" style={{ animation: "draw 9s linear infinite" }} />
        </svg>
      </div>
      <div className="wrap flex flex-col gap-6 py-10 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex items-center gap-2.5"><img src="/icon.svg" alt="" className="h-7 w-7" /><span className="font-semibold">Sideline</span></div>
          <p className="mt-3 max-w-md text-[13px] leading-relaxed text-[var(--ink-3)]">Reads public data from Jupiter (Polymarket on Solana), Kalshi and ESPN. Not financial advice. Prediction markets are not available in every country.</p>
        </div>
        <nav aria-label="Footer" className="flex gap-6 text-[14px]">
          <Link href="/app" className="link">App</Link>
          <Link href="/about" className="link">How it works</Link>
          <a href="https://github.com/let-the-dreamers-rise/sideline" className="link" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
      </div>
    </footer>
  );
}
