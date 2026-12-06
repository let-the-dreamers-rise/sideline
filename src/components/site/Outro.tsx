"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { animate, motion, useInView, useScroll, useTransform } from "motion/react";
import GameBoard from "@/components/GameBoard";
import { Reveal, useReduce } from "./Motion";
import Floodlight from "@/components/Floodlight";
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
  ["Does Sideline hold my funds or trade for me?", "No. It reads public position data and builds unsigned transactions. Before your wallet sees an exit, Sideline decodes it (you pay, only Jupiter is called, it is this exact position) and dry-runs it on mainnet. Nothing moves unless you sign, and Sideline never places a trade on its own."],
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
  const [pulse, setPulse] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const draw = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section ref={ref} className="wrap py-24 md:py-36" aria-labelledby="cta-h">
      <div className="glass relative overflow-hidden rounded-[28px] px-5 py-20 text-center md:py-28">
        <div className="atmo" aria-hidden>
          <div className="haze" />
          <div className="beam beam-l" /><div className="beam beam-r" />
          <div className="field absolute inset-0"><Floodlight pulse={pulse} pulseColor="amber" focus={[0.5, -0.04]} intensity={0.8} /></div>
          <div className="vignette" />
        </div>
        <svg viewBox="0 0 1200 200" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-6 h-28 w-full opacity-40" aria-hidden>
          <motion.path d="M0 120 H260 L270 112 H420 L430 126 H560 L570 60 L580 150 L590 100 H760 L770 92 H940 L950 40 H1200" fill="none" stroke="var(--needle)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" style={{ pathLength: draw }} />
        </svg>
        <div className="relative">
          <p className="eyebrow inline-block rounded-full border border-white/[0.08] bg-[#0b0d10]/75 px-3.5 py-1.5 backdrop-blur-md">Your next game</p>
          <Reveal as="h2" className="h1 mx-auto mt-4 max-w-[14ch]" text={"Watch it with\nthe story."} />
          <p className="lede mx-auto mt-5 max-w-lg">Paste any Solana wallet. Every open position lines up with its game, and your exit rule watches every play.</p>
          <form className="mx-auto mt-9 flex max-w-xl items-center gap-1.5 rounded-full border border-white/10 bg-[#0b0d10]/70 p-1.5 shadow-[0_20px_60px_-20px_rgba(255,181,71,.35)] backdrop-blur-xl transition-[border-color,box-shadow] duration-300 focus-within:border-[var(--needle)]/70 focus-within:shadow-[0_20px_70px_-15px_rgba(255,181,71,.55)]"
            onSubmit={(e) => { e.preventDefault(); setPulse((p) => p + 1); if (addr.trim()) router.push(`/w/${addr.trim()}`); }}>
            <label htmlFor="cta-addr" className="sr-only">Solana wallet address</label>
            <input id="cta-addr" value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Paste a Solana wallet"
              className="h-11 min-w-0 flex-1 bg-transparent pl-4 text-[15px] placeholder:text-[var(--ink-3)] focus:!shadow-none" />
            <button className="btn btn-primary !h-11 shrink-0 !rounded-full !px-5">Open game day <span className="arr" aria-hidden>→</span></button>
          </form>
          <p className="mt-5 text-[14px] text-[var(--ink-3)]">or <Link href="/w/demo" className="link">see a wallet holding live positions right now</Link></p>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  const { d } = useMemo(() => stepPath(GAME.series, 1200, 60, 4), []);
  const [live, setLive] = useState<number | null>(null);
  useEffect(() => { fetch("/api/slate").then((r) => r.json()).then((j) => setLive((j.live ?? []).length)).catch(() => undefined); }, []);
  const cols: [string, [string, string, boolean?][]][] = [
    ["Product", [["/app", "Open the app"], ["/w/demo", "Live wallet"], ["/g/POLY-1319644", "Replay a game"], ["/about", "How it works"]]],
    ["Data", [["https://dev.jup.ag/docs/prediction", "Jupiter Prediction API", true], ["https://docs.polymarket.com", "Polymarket CLOB", true], ["https://docs.kalshi.com", "Kalshi market data", true]]],
    ["Build", [["https://github.com/let-the-dreamers-rise/sideline", "GitHub", true], ["/api/backtest", "Backtest JSON"], ["#faq", "FAQ"]]],
  ];
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.06]">
      <div className="loop overflow-hidden opacity-60">
        <svg viewBox="0 0 1200 60" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
          <path d={d} fill="none" stroke="var(--ink-3)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" className="drawn" strokeDasharray="2600" strokeDashoffset="2600" style={{ animation: "draw 9s linear infinite" }} />
        </svg>
      </div>
      <div className="wrap grid gap-10 pb-10 pt-12 md:grid-cols-[1.3fr_repeat(3,1fr)]">
        <div>
          <div className="flex items-center gap-2.5"><img src="/icon.svg" alt="" className="h-8 w-8" /><span className="text-[17px] font-bold">Sideline</span></div>
          <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-[var(--ink-2)]">Game-day mode for the predictions you hold. Built on Solana.</p>
          <div className="mt-5 inline-flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 mono text-[11px] text-[var(--ink-2)]">
            <span className="live-pip" />{live == null ? "Reading Jupiter's feed…" : live ? `${live} game${live === 1 ? "" : "s"} live on Jupiter right now` : "Jupiter feed connected · no game in play right now"}
          </div>
        </div>
        {cols.map(([h, links]) => (
          <nav key={h} aria-label={h}>
            <div className="mono text-[11px] uppercase tracking-[0.18em] text-[var(--ink-3)]">{h}</div>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              {links.map(([href, label, ext]) => (
                <li key={label}>{ext
                  ? <a href={href} target="_blank" rel="noreferrer" className="link">{label} <span aria-hidden className="text-[var(--ink-3)]">↗</span></a>
                  : <Link href={href} className="link">{label}</Link>}</li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="wrap flex flex-col gap-2 border-t border-white/[0.06] py-5 text-[12px] leading-relaxed text-[var(--ink-3)] md:flex-row md:justify-between">
        <p className="max-w-2xl">Reads public data from Jupiter (Polymarket on Solana), Kalshi and ESPN. Never holds keys, never trades for you. Not financial advice; prediction markets are not available in every country.</p>
        <p className="mono">Solana Perps &amp; Prediction Markets · Dec 2026</p>
      </div>
      <div aria-hidden className="pointer-events-none select-none overflow-hidden">
        <div className="wordmark -mb-[0.16em] text-center">Sideline</div>
      </div>
    </footer>
  );
}
