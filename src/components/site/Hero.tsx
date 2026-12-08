"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { animate, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import { Reveal, useReduce } from "./Motion";
import Floodlight from "@/components/Floodlight";
import DotAthlete from "./DotAthlete";
import { CONTRACTS, GAME, QUAKES, STAKE, T0, T1, fmtC, fmtUsd, noisePath, priceAt, stepPath } from "./trace";

const W = 1000, H = 360, PAD = 24;
const toP = (t: number) => (t - T0) / (T1 - T0);

export default function Hero() {
  const reduce = useReduce();
  const section = useRef<HTMLElement>(null);
  const { d, x, y } = useMemo(() => stepPath(GAME.series, W, H, PAD), []);
  const noise = useMemo(() => noisePath(GAME.series, W, H, PAD), []);
  const firstLock = toP(QUAKES[0].t);

  // timeline head: intro autoplays to the first quake, then scroll scrubs to full time
  const intro = useMotionValue(1);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const head = useTransform(() => {
    const s = scrollYProgress.get();
    const i = intro.get();
    return s > 0.01 ? Math.max(i, firstLock + 0.01 + (1 - firstLock - 0.01) * Math.min(1, (s - 0.01) / 0.8)) : i;
  });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { intro.set(1); return; }
    intro.set(0);
    const c = animate(intro, firstLock + 0.012, { duration: 3.4, ease: [0.45, 0, 0.2, 1], delay: 0.5 });
    return () => c.stop();
  }, [intro, firstLock]);

  const clip = useTransform(head, (h) => `inset(0 ${((1 - h) * 100).toFixed(2)}% 0 0)`);
  const noiseOpacity = useTransform(head, (h) => (h < firstLock ? 0.9 : Math.max(0, 0.9 - (h - firstLock) * 30)));
  const cleanOpacity = useTransform(head, (h) => (h < firstLock ? 0.22 : Math.min(1, 0.22 + (h - firstLock) * 40)));
  const needleX = useTransform(head, (h) => `${h * 100}%`);

  const [state, setState] = useState({ hit: QUAKES.length, t: T1 });
  const priceRef = useRef<HTMLSpanElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const needleY = useMotionValue((y(priceAt(GAME.series, T1)) / H) * 100);
  const needleSpring = useSpring(needleY, { stiffness: 420, damping: 18, mass: 0.6 });
  const needleYs = useTransform(needleSpring, (v) => `${v}%`);
  useMotionValueEvent(head, "change", (h) => {
    const t = T0 + h * (T1 - T0);
    const locked = h >= firstLock;
    const jitter = locked ? 0 : (Math.sin(t * 0.9) + Math.sin(t * 2.3)) * 0.025;
    const p = Math.min(0.999, Math.max(0.01, priceAt(GAME.series, t) + jitter));
    needleY.set((y(p) / H) * 100);
    if (priceRef.current) priceRef.current.textContent = fmtC(p);
    if (valueRef.current) valueRef.current.textContent = fmtUsd(CONTRACTS * p);
    const hit = QUAKES.filter((q) => q.t <= t).length;
    setState((s) => (s.hit === hit ? s : { hit, t }));
  });

  const q = state.hit > 0 ? QUAKES[state.hit - 1] : null;
  const qUsd = q ? (q.after - q.before) * CONTRACTS : 0;

  // cursor-reactive depth
  const rx = useSpring(0, { stiffness: 120, damping: 16 }), ry = useSpring(0, { stiffness: 120, damping: 16 });
  const onMove = (e: React.PointerEvent) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 7);
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 6);
  };

  return (
    <section ref={section} className="relative" style={{ height: reduce ? "auto" : "185vh" }} aria-label="Sideline">
      <div className={`relative ${reduce ? "" : "sticky top-0 min-h-svh"}`} onPointerMove={onMove} onPointerLeave={() => { rx.set(0); ry.set(0); }}>
        <div className="atmo" aria-hidden>
          <div className="haze" />
          <div className="beam beam-l" /><div className="beam beam-r" />
          <div className="field absolute inset-0"><Floodlight pulse={state.hit} focus={[0.5, 0.1]} intensity={0.8} /></div>
          <div className="vignette" />
          <div className="horizon" />
        </div>
        <div aria-hidden className="pointer-events-none absolute right-[-4vw] top-[150px] h-[250px] w-[62vw] opacity-50 sm:h-[340px] lg:hidden">
          <DotAthlete pulse={state.hit} />
        </div>
        <div className="wrap relative flex min-h-svh flex-col justify-start pb-10 pt-20 md:justify-center md:pt-28">
          <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-end">
            <div>
              <Link href="/g/POLY-1319644" className="badge"><b>New</b>Exit rules, backtested on real finished games <span aria-hidden className="text-[var(--ink-3)]">→</span></Link>
              <p className="eyebrow mt-6">Game-day mode for prediction markets · Solana</p>
              <Reveal as="h1" className="h1 mt-4 max-w-[14ch] !text-[clamp(44px,7.4vw,96px)]" text={"Every play moves\nyour money."} />
              <Reveal as="p" className="serif mt-2 text-[clamp(26px,3.6vw,48px)] italic leading-tight text-[var(--ink-2)]" text="Sideline tells you which one." delay={4} />
              <div className="mt-6 hidden flex-wrap gap-3 lg:flex">
                <a href="#replay" className="btn btn-primary">Watch a real replay <span className="arr" aria-hidden>→</span></a>
                <Link href="/app" className="btn btn-ghost">Open the app</Link>
              </div>
            </div>
            <div aria-hidden className="relative hidden self-stretch lg:block">
              <div className="pointer-events-none absolute -bottom-6 -left-24 -right-16 -top-36"><DotAthlete pulse={state.hit} /></div>
            </div>
          </div>

          <div className="mt-8 grid items-stretch gap-6 lg:grid-cols-[1fr_340px]">
            <motion.figure style={{ rotateX: rx, rotateY: ry, transformPerspective: 1400 }} className="glass relative overflow-hidden rounded-2xl will-change-transform">
              <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5 mono text-[11px] text-[var(--ink-3)]">
                <span>{GAME.away} at {GAME.home} · {GAME.league} · {GAME.date}</span>
                <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[var(--needle)]" />real Polymarket prices via Jupiter</span>
              </figcaption>
              <div className="relative chart-paper !bg-transparent">
                <div className="relative">
                <motion.div aria-hidden className={`absolute inset-0 ${ready ? "" : "hero-clip-init"}`} style={{ clipPath: clip }}>
                  <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-full w-full">
                    <motion.path d={noise} fill="none" stroke="var(--ink-3)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" style={{ opacity: noiseOpacity }} />
                    <motion.path d={d} fill="none" stroke="var(--ink)" strokeWidth={2.4} vectorEffect="non-scaling-stroke" style={{ opacity: cleanOpacity }} />
                  </svg>
                </motion.div>
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="relative block h-[200px] w-full sm:h-[280px] lg:h-[300px]" aria-hidden>
                  {QUAKES.slice(0, state.hit).map((k) => (
                    <g key={k.t}>
                      <motion.line x1={x(k.t)} x2={x(k.t)} y1={PAD} y2={H - PAD} stroke="var(--up)" strokeWidth={1} strokeDasharray="3 4" vectorEffect="non-scaling-stroke"
                        initial={reduce ? false : { pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.7 }} transition={{ duration: 0.6 }} />
                      <line x1={x(k.t)} x2={x(k.t)} y1={y(k.before)} y2={y(k.after)} stroke="var(--up)" strokeWidth={3} vectorEffect="non-scaling-stroke" />
                    </g>
                  ))}
                </svg>
                <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ x: needleX }}>
                  <div className="absolute inset-y-0 left-0 w-px bg-[var(--needle)]/40" />
                  <motion.div className="absolute inset-0" style={{ y: needleYs }}>
                    <div className="absolute -left-[6px] -top-[6px] h-3 w-3 rounded-full bg-[var(--needle)] shadow-[0_0_18px_4px_rgba(255,181,71,.45)]" />
                  </motion.div>
                </motion.div>
                </div>
                <div className="min-h-[124px] sm:min-h-0">
                {q && (
                  <motion.div key={q.t} initial={reduce ? false : { opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 17 }}
                    className="relative m-3 rounded-xl border border-[var(--up)]/40 bg-[#0b0d10]/92 p-3 shadow-2xl backdrop-blur sm:absolute sm:right-4 sm:top-4 sm:m-0 sm:max-w-[340px]">
                    <div className="flex items-center justify-between gap-3 mono text-[11px] text-[var(--ink-3)]">
                      <span>{q.clock} · {q.type.toUpperCase()}</span><span>{GAME.home} {q.home}–{q.away} {GAME.away}</span>
                    </div>
                    <p className="mt-1.5 text-[13px] leading-snug text-[var(--ink)]"><span className="sm:hidden">{q.text.split(".").slice(1, 2).join(".").trim().split(" (")[0]} scores.</span><span className="hidden sm:inline">{q.text.split(".").slice(0, 2).join(".")}.</span></p>
                    <div className="mt-2 flex items-baseline justify-between mono">
                      <span className="text-[12px] text-[var(--ink-2)]">{GAME.team} {fmtC(q.before)} → {fmtC(q.after)}</span>
                      <span className="text-lg font-bold text-[var(--up)]">{fmtUsd(qUsd, true)}</span>
                    </div>
                  </motion.div>
                )}
                {!q && (
                  <div className="relative m-3 inline-block rounded-lg border border-[var(--rule)] bg-[#0b0d10]/80 px-3 py-2 mono text-[12px] text-[var(--ink-3)] sm:absolute sm:left-3 sm:top-3 sm:m-0">
                    {GAME.team} is moving. Why? <span className="text-[var(--ink-2)]" style={{ animation: "caret 1s steps(1) infinite" }}>_</span>
                  </div>
                )}
                </div>
              </div>
            </motion.figure>

            <div className="flex flex-col gap-4 lg:h-full">
              <div className="glass rounded-2xl p-4 lg:flex lg:flex-1 lg:flex-col">
                <div className="mono text-[11px] uppercase tracking-wider text-[var(--ink-3)]">${STAKE} on {GAME.team} at kickoff</div>
                <div className="mt-1 flex items-baseline gap-3 mono">
                  <span ref={valueRef} className="text-[40px] font-bold leading-none tracking-tight">{fmtUsd(CONTRACTS * priceAt(GAME.series, T1))}</span>
                  <span ref={priceRef} className="text-sm text-[var(--ink-2)]">{fmtC(priceAt(GAME.series, T1))}</span>
                </div>
                <ol className="mt-4 hidden space-y-2 border-t border-[var(--rule)] pt-3 lg:block" aria-label="Plays that moved it">
                  <li className="mono text-[10px] uppercase tracking-wider text-[var(--ink-3)]">Plays that moved it</li>
                  {QUAKES.map((k, n) => (
                    <li key={k.t} className={`flex items-baseline justify-between mono text-[12px] transition-opacity duration-500 ${n < state.hit ? "opacity-100" : "opacity-25"}`}>
                      <span className="text-[var(--ink-2)]">{k.clock} goal · {fmtC(k.before)} → {fmtC(k.after)}</span>
                      <span className="font-bold text-[var(--up)]">{fmtUsd((k.after - k.before) * CONTRACTS, true)}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-auto hidden border-t border-[var(--rule)] pt-3 mono text-[11px] leading-relaxed text-[var(--ink-3)] lg:block">
                  Cross-checked: Kalshi moved {fmtC(priceAt(GAME.kalshi, QUAKES[0].t - 1))} → {fmtC(priceAt(GAME.kalshi, QUAKES[0].t + 60))} on the same {QUAKES[0].clock} goal.
                </p>
              </div>
              <div className="lg:hidden"><Pitch /></div>
            </div>
          </div>
          <p className="mt-6 hidden mono text-[11px] text-[var(--ink-3)] md:block" aria-hidden>scroll to play the rest of the match ↓</p>
        </div>
      </div>
    </section>
  );
}

function Pitch() {
  return (
    <>
      <p className="lede">Your positions, synced to the game. Every swing tied to the play that caused it, explained in one line, checked against Kalshi and the ESPN model, with your exit one signature away.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href="#replay" className="btn btn-primary">Watch a real replay <span className="arr" aria-hidden>→</span></a>
        <Link href="/app" className="btn btn-ghost">Open the app</Link>
      </div>
    </>
  );
}
