"use client";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { Reveal, useReduce } from "./Motion";
import { CONTRACTS, GAME, QUAKES, fmtC, fmtUsd, stepPath } from "./trace";

const STEPS = [
  { k: "01", h: "Read the wallet", b: "Paste any Solana address or connect yours. Jupiter returns every open position: market, side, contracts, cost and what you could sell for. No login, no export." },
  { k: "02", h: "Find the game", b: "Each position is matched to the live game on ESPN by league, kickoff and team names, and to the same game on Kalshi by its ticker." },
  { k: "03", h: "Tie the move to the play", b: "Every play has a wall-clock timestamp. Sideline compares the price before and after each one and keeps the play that explains the swing." },
  { k: "04", h: "Exit in one signature", b: "Exit builds the real sell transaction on Jupiter for that exact position. Your wallet signs; nothing moves without you." },
];
const spring = { type: "spring" as const, stiffness: 260, damping: 18 };

function Stage({ i }: { i: number }) {
  const { d, x, y } = useMemo(() => stepPath(GAME.series, 600, 220, 16), []);
  const q = QUAKES[0];
  if (i === 0) return (
    <div className="space-y-2">
      <div className="mono text-[12px] text-[var(--ink-3)]">wallet · B8hY…3AJj</div>
      {[[`${GAME.team} City FC`, "YES", CONTRACTS.toFixed(1)], ["Draw", "NO", "120.0"], ["Over 2.5 goals", "YES", "64.5"]].map(([l, s, c], k) => (
        <motion.div key={l} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: k * 0.09 }}
          className="flex items-center justify-between rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-4 py-3">
          <span className="text-[14px]">{l}</span>
          <span className="mono text-[12px]"><span className={s === "YES" ? "text-[var(--up)]" : "text-[var(--down)]"}>{s}</span> · {c} ct</span>
        </motion.div>
      ))}
      <div className="pt-1 mono text-[10px] text-[var(--ink-3)]">layout example · positions come from GET /positions on Jupiter</div>
    </div>
  );
  if (i === 1) {
    const nodes = [["Jupiter", GAME.eventId], ["ESPN", "game 401879221"], ["Kalshi", "KXEPLGAME-26DEC01COVIPS"]];
    return (
      <div className="relative grid gap-4">
        {nodes.map(([a, b], k) => (
          <motion.div key={a} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: k * 0.14 }}
            className="relative flex items-center gap-3 rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-4 py-3">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-[var(--needle)]/60 mono text-[11px] text-[var(--needle)]">{k + 1}</span>
            <span className="text-[14px] font-semibold">{a}</span>
            <span className="ml-auto truncate mono text-[11px] text-[var(--ink-2)]">{b}</span>
          </motion.div>
        ))}
        <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, delay: 0.3 }} style={{ originY: 0 }} className="absolute bottom-6 left-[31px] top-6 -z-0 w-px bg-[var(--needle)]/50" />
        <div className="mono text-[11px] text-[var(--ink-3)]">one game, three sources, matched automatically for every position</div>
      </div>
    );
  }
  if (i === 2) return (
    <div>
      <svg viewBox="0 0 600 220" preserveAspectRatio="none" className="h-[190px] w-full rounded-xl border border-[var(--rule)] chart-paper" aria-hidden>
        <motion.path d={d} fill="none" stroke="var(--ink)" strokeWidth={2} vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: [0.2, 0.8, 0.2, 1] }} />
        {QUAKES.map((k, n) => (
          <motion.line key={k.t} x1={x(k.t)} x2={x(k.t)} y1={y(k.before)} y2={y(k.after)} stroke="var(--up)" strokeWidth={4} vectorEffect="non-scaling-stroke"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 + n * 0.3 }} />
        ))}
      </svg>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 1 }} className="mt-3 rounded-xl border border-[var(--up)]/40 bg-[var(--paper)] p-3 text-[13px]">
        <span className="mono text-[11px] text-[var(--ink-3)]">{q.clock} goal</span> · {GAME.team} {fmtC(q.before)} → {fmtC(q.after)} · <b className="text-[var(--up)]">{fmtUsd((q.after - q.before) * CONTRACTS, true)}</b>
      </motion.div>
    </div>
  );
  const bytes = "0180010203a1f4c9e2b7d05a8833c1ff72e0094b6d1e5f0a7c3b28d94e6f1a20b7c8d9e0f1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f7";
  return (
    <div className="space-y-3">
      <div aria-label="illustrative transaction bytes" className="overflow-hidden rounded-xl border border-[var(--rule)] bg-[var(--paper)] p-3 mono text-[11px] leading-5 text-[var(--ink-3)]">
        {[0, 1, 2, 3].map((r) => (
          <motion.div key={r} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: r * 0.12 }} className="truncate">{bytes.slice(r * 7, r * 7 + 64)}…</motion.div>
        ))}
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 mono text-[12px] [&>span]:truncate">
        <span className="text-[var(--ink-3)]">Sell</span><span>{CONTRACTS.toFixed(1)} YES</span>
        <span className="text-[var(--ink-3)]">Built by</span><span>Jupiter Prediction API</span>
        <span className="text-[var(--ink-3)]">Signer</span><span>you, in your wallet</span>
        <span className="text-[var(--ink-3)]">Size</span><span>744 bytes in our mainnet test</span>
      </div>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.4 }} className="rounded-xl bg-[var(--up)] px-4 py-3 text-center font-semibold text-[#06140d]">Sign &amp; exit</motion.div>
    </div>
  );
}

export default function Story() {
  const reduce = useReduce();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const bar = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });
  const [i, setI] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setI(Math.min(STEPS.length - 1, Math.floor(v * STEPS.length * 0.999))));

  if (reduce) return (
    <section id="story" className="wrap py-24">
      <h2 className="h2">How it works</h2>
      <ol className="mt-10 grid gap-10 md:grid-cols-2">{STEPS.map((s, k) => <li key={s.k}><div className="mono text-[var(--needle)]">{s.k}</div><h3 className="mt-2 text-2xl font-semibold">{s.h}</h3><p className="lede mt-2">{s.b}</p><div className="mt-4 rounded-2xl border border-[var(--rule)] bg-[var(--paper-2)] p-4"><Stage i={k} /></div></li>)}</ol>
    </section>
  );

  return (
    <section id="story" ref={ref} style={{ height: `${STEPS.length * 85 + 40}vh` }} className="relative">
      <div className="sticky top-0 flex min-h-svh flex-col justify-center overflow-hidden py-20">
        <div className="wrap">
          <div className="flex items-end justify-between gap-6">
            <Reveal as="h2" className="h2 max-w-[16ch]" text={"From a wallet to\nthe play, in four steps."} />
            <span className="hidden mono text-[12px] text-[var(--ink-3)] md:block">{String(i + 1).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}</span>
          </div>
          <div className="mt-6 h-px w-full bg-[var(--rule)]"><motion.div className="h-px origin-left bg-[var(--needle)]" style={{ scaleX: bar }} /></div>
          <div className="mt-8 grid gap-8 md:grid-cols-[1fr_1.1fr] md:gap-14">
            <ol className="order-2 space-y-1 md:order-1">
              {STEPS.map((s, k) => (
                <li key={s.k} className={`rounded-xl border p-4 transition-[opacity,border-color,background-color] duration-500 ${k === i ? "border-[var(--rule)] bg-[var(--paper-2)] opacity-100" : "border-transparent opacity-40"} ${k === i ? "" : "max-md:hidden"}`}>
                  <div className="flex items-baseline gap-3"><span className="mono text-[12px] text-[var(--needle)]">{s.k}</span><h3 className="text-xl font-semibold md:text-2xl">{s.h}</h3></div>
                  <p className={`mt-2 text-[15px] leading-relaxed text-[var(--ink-2)] ${k === i ? "" : "md:hidden"}`}>{s.b}</p>
                </li>
              ))}
            </ol>
            <div className="order-1 min-h-[300px] min-w-0 overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--paper-2)] p-4 sm:p-6 md:order-2">
              <AnimatePresence mode="wait">
                <motion.div key={i} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.35 }}>
                  <Stage i={i} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
