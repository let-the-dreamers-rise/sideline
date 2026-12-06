"use client";
// Exit rule for the held side: armed during the game, fires on the play that meets it,
// then puts a ready-to-sign Jupiter exit in front of the holder. Backtested on real finished games.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Play, Position, PricePoint } from "@/lib/types";
import { priceAt } from "@/lib/poly";
import { attribute } from "@/lib/swings";
import { cents, usd } from "@/lib/fmt";
import { decodeRule, describe, encodeRule, firstFire, settle, type ExitRule } from "@/lib/rules";
import ExitPanel from "./ExitPanel";
import { blinkUrl } from "@/lib/actions";
import { RuleChips } from "./ui";
import Link from "next/link";
import { getState, pushAlert, setDefaultRule, setRule as saveRule, useStore } from "@/lib/store";

type Result = { rule: string; label: string; legs: number; fired: number; helped: number; hurt: number; netUsd: number; staked: number };
type Backtest = { games: { eventId: string }[]; results: Result[] };

let btCache: Promise<Backtest | null> | null = null;
const loadBacktest = () => (btCache ??= fetch("/api/backtest").then((r) => (r.ok ? r.json() : null)).catch(() => null));

export default function RuleCard({ series, plays, side, contracts, start, head, isLive, isPost, position, label, periodName }: {
  series: PricePoint[]; plays: Play[]; side: "YES" | "NO"; contracts: number; start: number; head: number;
  isLive: boolean; isPost: boolean; position?: Position; label: string; periodName: (n: number) => string;
}) {
  // a real position keeps its own rule (set here or on the Rules page); otherwise the default rule applies
  const own = useStore((s) => (position ? s.rules[position.pubkey] : undefined));
  const code = useStore((s) => {
    const o = position ? s.rules[position.pubkey] : undefined;
    return o?.paused ? "off" : o?.rule ?? s.defaultRule;
  });
  const rule = useMemo(() => (code === "off" ? null : decodeRule(code)), [code]);
  const choose = (r: ExitRule | null) => {
    if (position) saveRule(position.pubkey, r, { label: position.label, eventId: position.eventId, eventTitle: position.eventTitle, side: position.side });
    else setDefaultRule(r);
  };

  const swings = useMemo(() => attribute(plays, series, { top: 99 }), [plays, series]);
  const fire = useMemo(() => (rule ? firstFire(rule, series, plays, side, start, head, swings) : null), [rule, series, plays, side, start, head, swings]);

  const [bt, setBt] = useState<Backtest | null>(null);
  useEffect(() => { loadBacktest().then(setBt); }, []);
  const res = rule && bt?.results.find((r) => r.rule === encodeRule(rule));
  const best = bt?.results.filter((r) => r.fired >= 3).sort((a, b) => b.netUsd - a.netUsd)[0];

  // live: alert once when it fires
  // real money on a live game: each big swing goes to the Alerts inbox (and a notification if allowed)
  const lastSwing = swings.filter((s) => s.play.t <= head).at(-1);
  useEffect(() => {
    if (!isLive || !position || !lastSwing) return;
    const move = side === "YES" ? lastSwing.delta : -lastSwing.delta;
    if (Math.abs(move) * 100 < getState().prefs.swingCents || Date.now() / 1000 - lastSwing.play.t > 15 * 60) return;
    const u = move * contracts;
    pushAlert({ id: `swing:${position.pubkey}:${lastSwing.play.id}`, t: Date.now(), kind: "swing", usd: u, eventId: position.eventId, positionPubkey: position.pubkey,
      title: `${u >= 0 ? "+" : "−"}$${Math.abs(u).toFixed(2)} · ${position.eventTitle}`, body: `${lastSwing.play.type ? lastSwing.play.type + ": " : ""}${lastSwing.play.text.slice(0, 140)}` }, document.hidden);
  }, [isLive, position, lastSwing, side, contracts]);

  const told = useRef<string | null>(null);
  useEffect(() => {
    if (!fire || !isLive || told.current === `${fire.t}`) return;
    told.current = `${fire.t}`;
    try { navigator.vibrate?.([120, 60, 120]); } catch { /* ignore */ }
    const fresh = Date.now() / 1000 - fire.t < 20 * 60;
    pushAlert({
      id: `rule:${position?.pubkey ?? label}:${fire.t}`, t: Date.now(), kind: "rule",
      title: `Exit rule fired · ${label}`, body: `${fire.reason}${fire.play ? ` on ${fire.play.type || "a play"}` : ""}. Your exit is ready to sign.`,
      eventId: position?.eventId, positionPubkey: position?.pubkey, owner: position?.owner, usd: contracts * fire.price,
    }, fresh);
  }, [fire, isLive, label, position, contracts]);

  const you = (p: number) => (side === "YES" ? p : 1 - p);
  const exitUsd = fire ? contracts * fire.price : 0;
  const ended = isPost && head >= (series.at(-1)?.t ?? 0) - 60;
  const holdUsd = ended ? contracts * you(settle(series)) : contracts * you(priceAt(series, head) ?? 0.5);
  const diff = exitUsd - holdUsd;

  return (
    <div className={`mt-3 rounded-xl border p-3 ${fire ? "border-amber/60 bg-amber/5" : "border-line bg-panel2/40"}`}>
      <div className="flex items-center justify-between">
        <div className="text-[11px] uppercase tracking-wider text-mute">Exit rule</div>
        <span className={`text-[11px] font-semibold ${fire ? "text-amber" : rule ? "text-up" : "text-dim"}`}>{fire ? "FIRED" : rule ? "ARMED" : "OFF"}</span>
      </div>
      <div className="mt-2"><RuleChips value={code} onPick={choose} /></div>
      {rule && <p className="mt-2 text-[12px] text-ink/90">{describe(rule)} on {label}.{" "}
        <span className="text-dim">{position ? (own ? "Rule for this position." : "Your default rule.") : "Your default rule."} <Link href="/rules" className="underline underline-offset-2 hover:text-mute">Manage</Link></span></p>}

      {fire ? (
        <div className="rise mt-2 text-[13px] leading-snug">
          <div><b>{fire.play ? `${periodName(fire.play.period)} ${fire.play.clock}` : "Fired"}</b> · {fire.reason}{fire.play ? `: ${fire.play.text.slice(0, 90)}${fire.play.text.length > 90 ? "…" : ""}` : ""}</div>
          <div className="mt-1.5 grid grid-cols-2 gap-x-3 text-[12px] num">
            <span className="text-mute">Rule exits at</span><span>{cents(fire.price)} = <b>{usd(exitUsd)}</b></span>
            <span className="text-mute">{ended ? "Holding to the end" : "Holding now"}</span><span>{usd(holdUsd)}</span>
            <span className="text-mute">Rule vs holding</span><span className={diff >= 0 ? "text-up" : "text-down"}><b>{usd(diff, true)}</b></span>
          </div>
          {isLive && position && position.status === "open" && <ExitPanel p={position} auto />}
          {isLive && position && position.status === "open" && (
            <a href={blinkUrl(location.origin, position.owner, position.pubkey)} target="_blank" rel="noreferrer" className="mt-2 block text-center text-[12px] text-mute underline underline-offset-2 hover:text-ink">
              Not at your computer? Exit from any Solana wallet with this Blink
            </a>
          )}
          {isLive && !position && <p className="mt-1.5 text-[12px] text-mute">With a real position, Sideline builds the Jupiter exit here the moment the rule fires. You sign once.</p>}
        </div>
      ) : rule ? (
        <p className="mt-2 text-[12px] text-mute">{isLive ? "Watching every play. If it fires you get an alert and a ready-to-sign exit." : isPost ? "Has not fired yet at this point of the replay." : "Arms at kickoff."}</p>
      ) : null}

      {res && res.legs > 0 && (
        <p className="mt-2 border-t border-line pt-2 text-[11px] leading-snug text-dim">
          Backtest on {bt!.games.length} finished games ({res.legs} sides, ${res.staked.toLocaleString()} staked): fired {res.fired}×, helped {res.helped}, sold a comeback {res.hurt}. Net vs holding <span className={res.netUsd >= 0 ? "text-up" : "text-down"}>{usd(res.netUsd, true)}</span>.
          {best && best.rule !== res.rule && <> Best on the same games: <button className="underline" onClick={() => choose(decodeRule(best.rule))}>{best.label.replace("Exit if ", "")}</button> ({usd(best.netUsd, true)}).</>}
        </p>
      )}
    </div>
  );
}
