"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Reveal } from "./Motion";
import { CONTRACTS, GAME, QUAKES, fmtC, fmtUsd } from "./trace";

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition-[background-color,border-color] duration-300 ${scrolled ? "border-b border-[var(--rule)] bg-[#0b0d10]/80 backdrop-blur-md" : "border-b border-transparent"}`}>
      <nav className="wrap flex h-16 items-center justify-between" aria-label="Main">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <span className="text-[17px] font-semibold tracking-tight">Sideline</span>
        </Link>
        <div className="flex items-center gap-5 text-[14px]">
          <a href="#story" className="link hidden md:inline">How it works</a>
          <a href="#replay" className="link hidden md:inline">Replay</a>
          <a href="#faq" className="link hidden md:inline">FAQ</a>
          <Link href="/app" className="btn btn-primary !h-10 !px-4 !text-[14px]">Open the app</Link>
        </div>
      </nav>
    </header>
  );
}

const SOURCES = ["Jupiter Prediction API", "Polymarket liquidity on Solana", "Kalshi market data", "ESPN play-by-play", "ESPN win probability", "Claude explanations", "Solana transactions"];

export function Marquee() {
  const row = [...SOURCES, ...SOURCES];
  return (
    <section aria-label="What Sideline reads from" className="tape-host border-y border-[var(--rule)] bg-[var(--paper-2)] py-4">
      <div className="wrap mb-2 mono text-[10px] uppercase tracking-[0.2em] text-[var(--ink-3)]">Reads from, live</div>
      <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
        <ul className="tape">
          {row.map((s, i) => (
            <li key={i} aria-hidden={i >= SOURCES.length} className="flex shrink-0 items-center gap-6 pr-6 mono text-[13px] text-[var(--ink-2)] sm:text-[15px]">
              {s}<span className="inline-block h-[14px] w-[34px]"><svg viewBox="0 0 34 14" className="h-full w-full"><path d="M0 7h9l3-6 4 12 3-9 2 3h13" fill="none" stroke="var(--needle)" strokeWidth="1.4" /></svg></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Drag the divider: left is a bare ticker, right is the same minute as Sideline sees it. */
export function BeforeAfter() {
  const q = QUAKES[0];
  const win = useMemo(() => GAME.series.filter(([t]) => t >= q.t - 600 && t <= q.t + 420), [q.t]);
  const W = 600, H = 240;
  const geo = useMemo(() => {
    const t0 = win[0][0], t1 = win[win.length - 1][0];
    const x = (t: number) => ((t - t0) / (t1 - t0)) * W;
    const y = (p: number) => 20 + (1 - (p - 0.3) / 0.45) * (H - 40);
    let d = "";
    win.forEach(([t, p], i) => { d += (i ? "L" : "M") + x(t).toFixed(1) + "," + y(p).toFixed(1) + (i < win.length - 1 ? "H" + x(win[i + 1][0]).toFixed(1) : ""); });
    return { d, x, y };
  }, [win]);
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  // on phones start the divider further left so the Sideline card is readable
  useEffect(() => { if (window.innerWidth < 640) setPos(38); }, []);
  // the bare ticker twitches through the real prices of that minute
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const el = box.current; if (!el) return;
    let id = 0;
    const io = new IntersectionObserver(([e]) => { clearInterval(id); if (e.isIntersecting && !matchMedia("(prefers-reduced-motion: reduce)").matches) id = window.setInterval(() => setTick((t) => t + 1), 650); });
    io.observe(el); return () => { io.disconnect(); clearInterval(id); };
  }, []);
  const tp = win[tick % win.length][1];
  const usd = (q.after - q.before) * CONTRACTS;

  return (
    <section className="wrap py-24 md:py-36" aria-labelledby="ba-h">
      <p className="eyebrow">Before and after</p>
      <Reveal as="h2" className="h2 mt-4 max-w-[18ch]" text={"A number twitching,\nor a story you can act on."} />
      <div ref={box} className="relative mt-10 select-none overflow-hidden rounded-2xl border border-[var(--rule)] chart-paper touch-pan-y" style={{ height: "clamp(360px, 46vw, 440px)" }}>
        {/* AFTER (full) */}
        <div className="absolute inset-0 p-4 sm:p-6">
          <div className="mono text-[11px] uppercase tracking-wider text-[var(--up)]">With Sideline</div>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-3 h-[52%] w-full" aria-hidden>
            <path d={geo.d} fill="none" stroke="var(--ink)" strokeWidth={2.2} vectorEffect="non-scaling-stroke" />
            <line x1={geo.x(q.t)} x2={geo.x(q.t)} y1={geo.y(q.before)} y2={geo.y(q.after)} stroke="var(--up)" strokeWidth={4} vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="ml-auto mt-3 max-w-[62%] rounded-xl border border-[var(--up)]/40 bg-[#0b0d10]/90 p-3 sm:max-w-md">
            <div className="mono text-[11px] text-[var(--ink-3)]">{q.clock} · GOAL · {GAME.home} 1–0</div>
            <p className="mt-1 text-[13px] leading-snug sm:text-[14px]">Thomas-Asante scores for Coventry. That lifted {GAME.team} from {fmtC(q.before)} to {fmtC(q.after)}, <b className="text-[var(--up)]">{fmtUsd(usd, true)}</b> on your $100.</p>
          </div>
        </div>
        {/* BEFORE (clipped) */}
        <div className="absolute inset-0 bg-[var(--paper-2)] p-4 sm:p-6" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} aria-hidden={pos < 10}>
          <div className="mono text-[11px] uppercase tracking-wider text-[var(--down)]">A bare ticker</div>
          <div className="mt-6 mono text-[clamp(56px,11vw,120px)] font-bold leading-none text-[var(--ink-2)]">{fmtC(tp)}</div>
          <div className="mt-3 mono text-[13px] text-[var(--ink-3)]">{GAME.team} to win · why did it move? <span className="text-[var(--ink-2)]">—</span></div>
        </div>
        {/* divider */}
        <div className="pointer-events-none absolute inset-y-0 w-px bg-[var(--needle)]" style={{ left: `${pos}%` }}>
          <div className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[var(--needle)] bg-[var(--paper)] mono text-[13px] text-[var(--needle)]">⇆</div>
        </div>
        <input type="range" min={4} max={96} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Compare a bare ticker with Sideline" className="absolute inset-x-0 bottom-0 h-full w-full cursor-ew-resize opacity-0" />
      </div>
      <p className="mt-3 mono text-[11px] text-[var(--ink-3)]">Real prices from {GAME.away} at {GAME.home}, {GAME.date}, the minutes around the {q.clock} goal. Drag to compare.</p>
    </section>
  );
}
