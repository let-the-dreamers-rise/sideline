"use client";
// Backtest lab: every exit rule replayed on last week's finished games, with real minute prices and real plays.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader, RULE_KIND_NAME, Stat } from "@/components/ui";
import { decodeRule } from "@/lib/rules";
import { setDefaultRule, useStore } from "@/lib/store";
import { LEAGUE_NAME, cents, usd } from "@/lib/fmt";

type Leg = { game: string; eventId: string; side: string; kickoff: number; held: number; exited: number; fired?: { clock: string; reason: string; price: number } };
type Result = { rule: string; label: string; legs: number; fired: number; helped: number; hurt: number; netUsd: number; heldUsd: number; exitedUsd: number; staked: number; examples: Leg[] };
type Resp = { games: { eventId: string; title: string; league: string }[]; method: string; results: Result[] };

export default function Backtest() {
  const [d, setD] = useState<Resp | null>(null);
  const [err, setErr] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const def = useStore((s) => s.defaultRule);
  useEffect(() => { fetch("/api/backtest").then((r) => r.json()).then((j: Resp) => { setD(j); const best = [...j.results].filter((r) => r.fired >= 3).sort((a, b) => b.netUsd - a.netUsd)[0]; setSel(best?.rule ?? j.results[0]?.rule ?? null); }).catch(() => setErr(true)); }, []);

  const sorted = useMemo(() => [...(d?.results ?? [])].sort((a, b) => b.netUsd - a.netUsd), [d]);
  const cur = d?.results.find((r) => r.rule === sel);
  const max = Math.max(1, ...sorted.map((r) => Math.abs(r.netUsd)));

  return (
    <>
      <PageHeader kicker="Backtest lab" title="Would a rule have saved you money?"
        sub={d ? d.method : "Replaying every rule on last week's finished games, on real minute-by-minute prices and real plays…"} />
      {err && <p className="text-down">The backtest could not load right now. Try again in a minute.</p>}
      {!d && !err && <div className="skeleton h-96 rounded-2xl border border-line" />}

      {d && (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <section className="glass-card rounded-2xl p-4">
            <div className="mb-2 flex justify-between text-[11px] uppercase tracking-wider text-dim"><span>Rule</span><span>Net vs holding to the end</span></div>
            <ul className="space-y-1">
              {sorted.map((r) => {
                const k = decodeRule(r.rule)?.kind;
                return (
                  <li key={r.rule}>
                    <button onClick={() => setSel(r.rule)} aria-pressed={sel === r.rule} className={`press grid w-full grid-cols-[1fr_140px] items-center gap-3 rounded-xl px-3 py-2.5 text-left ${sel === r.rule ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"}`}>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold">{r.label.replace("Exit if ", "")}</span>
                        <span className="block text-[12px] text-dim">{k && RULE_KIND_NAME[k]} · fired {r.fired}× of {r.legs}{def === r.rule && <span className="text-amber"> · your default</span>}</span>
                      </span>
                      <span className="flex items-center justify-end gap-2">
                        <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.05]">
                          <span className={`absolute inset-y-0 ${r.netUsd >= 0 ? "left-1/2 bg-up" : "right-1/2 bg-down"}`} style={{ width: `${(Math.abs(r.netUsd) / max) * 50}%` }} />
                        </span>
                        <span className={`num w-16 text-right text-[13px] font-bold ${r.netUsd >= 0 ? "text-up" : "text-down"}`}>{usd(r.netUsd, true)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {cur && (
            <section>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Net vs holding" v={usd(cur.netUsd, true)} tone={cur.netUsd >= 0 ? "up" : "down"} hint={`on $${cur.staked.toLocaleString()} staked`} />
                <Stat label="Fired" v={`${cur.fired} of ${cur.legs}`} hint={`${cur.helped} saved money · ${cur.hurt} sold a comeback`} />
              </div>
              <button onClick={() => setDefaultRule(decodeRule(cur.rule))} disabled={def === cur.rule}
                className="press mt-3 w-full rounded-xl bg-gradient-to-b from-[#ffc56b] to-[#ffad33] py-2.5 text-sm font-bold text-bg disabled:opacity-50">
                {def === cur.rule ? "This is your default rule" : "Use as my default rule"}
              </button>
              <h3 className="mt-6 text-[11px] uppercase tracking-wider text-mute">Biggest calls</h3>
              <ul className="mt-2 space-y-2">
                {cur.examples.map((l) => {
                  const diff = l.exited - l.held;
                  return (
                    <li key={l.eventId + l.side} className="glass-card rounded-xl p-3 text-[13px]">
                      <div className="flex justify-between gap-3"><Link href={`/g/${l.eventId}`} className="truncate font-semibold hover:text-amber">{l.game}</Link><span className={`num font-bold ${diff >= 0 ? "text-up" : "text-down"}`}>{usd(diff, true)}</span></div>
                      <div className="mt-0.5 text-mute">$100 on {l.side} at {cents(l.kickoff)}. {l.fired ? `Rule sold at ${cents(l.fired.price)} (${l.fired.reason}) for ${usd(l.exited)}` : ""}; holding paid {usd(l.held)}.</div>
                    </li>
                  );
                })}
                {!cur.examples.length && <li className="text-mute">This rule never fired on these games.</li>}
              </ul>
            </section>
          )}
        </div>
      )}

      {d && (
        <section className="mt-10">
          <h2 className="text-[11px] uppercase tracking-wider text-mute">Games in this backtest · {d.games.length}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {d.games.map((g) => <Link key={g.eventId} href={`/g/${g.eventId}`} className="press rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-mute hover:border-amber/50 hover:text-ink">{LEAGUE_NAME[g.league] ?? g.league} · {g.title}</Link>)}
          </div>
        </section>
      )}
    </>
  );
}
