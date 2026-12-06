"use client";
// Every exit rule in one place: the default for new positions, and an override per open game position.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Empty, PageHeader, RULE_KIND_NAME, RuleChips } from "@/components/ui";
import { clearRule, pauseRule, setDefaultRule, setRule, useStore } from "@/lib/store";
import { decodeRule, describe, type ExitRule } from "@/lib/rules";
import type { Position } from "@/lib/types";
import { cents, kickoff, usd } from "@/lib/fmt";
import { getWallet, isGameTitle } from "@/lib/client";

type Result = { rule: string; label: string; legs: number; fired: number; helped: number; hurt: number; netUsd: number };

/** How far the price is from firing, in cents on the held side (null for the per-play rule). */
function distance(r: ExitRule, p: Position) {
  const px = p.sellPrice;
  if (r.kind === "floor") return Math.round((px - r.value) * 100);
  if (r.kind === "lock") return Math.round((r.value - px) * 100);
  return null;
}

export default function Rules() {
  const active = useStore((s) => s.active);
  const label = useStore((s) => s.wallets.find((w) => w.addr === s.active)?.label);
  const def = useStore((s) => s.defaultRule);
  const rules = useStore((s) => s.rules);
  const [pos, setPos] = useState<Position[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [bt, setBt] = useState<Result[] | null>(null);

  useEffect(() => {
    if (!active) { setPos([]); return; }
    setPos(null); setErr(null);
    getWallet(active)
      .then((j) => setPos(j.games.flatMap((g) => g.positions).filter((p) => p.status === "open" && !p.claimable && p.sellPrice < 0.995 && isGameTitle(p.eventTitle)).sort((a, b) => Number(b.isLive) - Number(a.isLive) || a.beginAt - b.beginAt)))
      .catch((e) => { setErr((e as Error).message); setPos([]); });
  }, [active]);
  useEffect(() => { fetch("/api/backtest").then((r) => r.json()).then((j) => setBt(j.results ?? [])).catch(() => setBt([])); }, []);

  const defRule = def === "off" ? null : decodeRule(def);
  const btFor = (code: string) => bt?.find((r) => r.rule === code);
  const best = useMemo(() => bt?.filter((r) => r.fired >= 3).sort((a, b) => b.netUsd - a.netUsd)[0], [bt]);
  const stale = Object.entries(rules).filter(([k]) => pos && !pos.some((p) => p.pubkey === k));
  const armed = (pos ?? []).filter((p) => { const o = rules[p.pubkey]; return !o?.paused && (o?.rule ?? def) !== "off"; }).length;

  return (
    <>
      <PageHeader kicker="Exit rules" title="Your stop-losses for game day"
        sub="A rule watches every play of a live game. When it is met, Sideline alerts you and builds the Jupiter exit, checked before you sign. It never sells on its own." />

      <section className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-amber">Default rule</div>
            <div className="mt-1 text-lg font-semibold">{defRule ? describe(defRule) : "Off"}</div>
            <p className="mt-1 text-[13px] text-mute">Applies to every game position that has no rule of its own, including new ones.</p>
          </div>
          {defRule && btFor(def) && <BtBadge r={btFor(def)!} />}
        </div>
        <div className="mt-3"><RuleChips value={def} onPick={setDefaultRule} size="md" /></div>
        {best && best.rule !== def && (
          <p className="mt-3 text-[12px] text-dim">Best on last week&apos;s finished games: <button className="text-amber underline underline-offset-2" onClick={() => setDefaultRule(decodeRule(best.rule))}>{best.label.replace("Exit if ", "")}</button> ({usd(best.netUsd, true)} vs holding). <Link href="/backtest" className="underline underline-offset-2">See the backtest</Link></p>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-end justify-between">
          <h2 className="display text-2xl">Per position</h2>
          {pos && pos.length > 0 && <span className="text-[12px] text-mute">{armed} of {pos.length} armed · {label}</span>}
        </div>
        {!active && <div className="mt-4"><Empty title="No wallet yet" body="Connect or watch a wallet to set a rule on each of its game positions." cta={{ href: "/portfolio", label: "Add a wallet" }} /></div>}
        {active && pos === null && <div className="skeleton mt-4 h-40 rounded-2xl border border-line" />}
        {err && <p className="mt-4 text-[13px] text-down">Could not read this wallet from Jupiter right now ({err}). <button className="underline" onClick={() => location.reload()}>Retry</button></p>}
        {active && !err && pos?.length === 0 && <div className="mt-4"><Empty title="No open game positions" body="This wallet holds no open sports positions right now. Your default rule will apply the moment it does." cta={{ href: "/app", label: "See today's games" }} /></div>}
        <div className="mt-4 space-y-3">
          {pos?.map((p) => {
            const own = rules[p.pubkey];
            const code = own?.rule ?? def;
            const r = code === "off" ? null : decodeRule(code);
            const d = r && !own?.paused ? distance(r, p) : null;
            const meta = { label: p.label, eventId: p.eventId, eventTitle: p.eventTitle, side: p.side };
            return (
              <div key={p.pubkey} className={`glass-card rounded-2xl p-4 ${own?.paused ? "opacity-70" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-mute">
                      {p.isLive ? <span className="flex items-center gap-1 text-down"><span className="live-dot h-1.5 w-1.5 rounded-full bg-down" />live</span> : <span>{kickoff(p.beginAt)}</span>}
                      <span>·</span><span>{own ? (own.paused ? "paused" : "own rule") : "default rule"}</span>
                    </div>
                    <Link href={`/g/${p.eventId}`} className="mt-0.5 block truncate font-semibold hover:text-amber">{p.eventTitle}</Link>
                    <div className="text-[13px] text-mute">{p.label} <b className={p.side === "YES" ? "text-up" : "text-down"}>{p.side}</b> · {p.contracts.toFixed(2)} @ {cents(p.avgPrice)} · bid {cents(p.sellPrice)} · {usd(p.valueUsd)}</div>
                  </div>
                  <div className="text-right">
                    <div className={`text-[13px] font-semibold ${own?.paused || !r ? "text-dim" : "text-up"}`}>{own?.paused ? "Paused" : r ? describe(r) : "Off"}</div>
                    {d != null && <div className="num text-[12px] text-mute">{d <= 0 ? "met now" : `${d}¢ away`} · {r && RULE_KIND_NAME[r.kind]}</div>}
                    {r?.kind === "drop" && !own?.paused && <div className="text-[12px] text-mute">checks every play</div>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <RuleChips value={own?.paused ? "" : code} onPick={(x) => setRule(p.pubkey, x, meta)} />
                  <div className="flex gap-3 text-[12px]">
                    {own && <button className="text-mute underline underline-offset-2 hover:text-ink" onClick={() => pauseRule(p.pubkey, !own.paused)}>{own.paused ? "resume" : "pause"}</button>}
                    {own && <button className="text-mute underline underline-offset-2 hover:text-ink" onClick={() => clearRule(p.pubkey)}>use default</button>}
                    {!own && <button className="text-mute underline underline-offset-2 hover:text-ink" onClick={() => { setRule(p.pubkey, r, meta); pauseRule(p.pubkey, true); }}>pause</button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {stale.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[11px] uppercase tracking-wider text-mute">Rules on positions no longer open in this wallet</h2>
          <div className="mt-2 divide-y divide-line rounded-xl border border-line bg-panel/60">
            {stale.map(([k, r]) => (
              <div key={k} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                <span className="min-w-0 truncate">{r.eventTitle} · <span className="text-mute">{r.label} {r.side}</span></span>
                <span className="text-mute">{r.rule === "off" ? "off" : describe(decodeRule(r.rule)!)}</span>
                <button className="text-dim underline" onClick={() => clearRule(k)}>remove</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10 grid gap-3 sm:grid-cols-3">
        {[
          ["Stop-loss", "Exit if your side falls below a price. Arms only once the price has been above it, so it never fires at kickoff."],
          ["Bail-out", "Exit if a single play costs you a set amount. Sideline ties each price move to the play that caused it."],
          ["Take-profit", "Exit if your side reaches a price, so a late comeback can't take back a win you already had."],
        ].map(([h, b]) => (
          <div key={h} className="rounded-2xl border border-line p-4"><div className="text-[13px] font-semibold">{h}</div><p className="mt-1 text-[13px] leading-relaxed text-mute">{b}</p></div>
        ))}
      </section>
    </>
  );
}

function BtBadge({ r }: { r: Result }) {
  return (
    <Link href="/backtest" className="rounded-xl border border-line px-3 py-2 text-right text-[12px] hover:border-amber/50">
      <div className="text-dim">Backtest, {r.legs} sides</div>
      <div className="num"><span className={r.netUsd >= 0 ? "text-up" : "text-down"}>{usd(r.netUsd, true)}</span> <span className="text-mute">vs holding · fired {r.fired}×</span></div>
    </Link>
  );
}
