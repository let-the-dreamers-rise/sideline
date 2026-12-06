"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameContext, OutcomeView } from "@/lib/game";
import type { Play, Position, PricePoint, Swing } from "@/lib/types";
import { priceAt } from "@/lib/poly";
import { cents, pct, usd, LEAGUE_NAME } from "@/lib/fmt";
import { fallbackLine } from "@/lib/lines";
import PriceChart, { type Line } from "./PriceChart";
import ExitPanel from "./ExitPanel";
import RuleCard from "./RuleCard";
import { getState, pushAlert } from "@/lib/store";

const PALETTE = ["#ffb547", "#6cb6ff", "#c58cff"];

interface Holding {
  key: string;
  marketId: string;
  label: string;
  side: "YES" | "NO";
  contracts: number;
  cost: number;
  position?: Position;
}

function youPrice(series: PricePoint[], t: number, side: "YES" | "NO", fallback: number) {
  const p = priceAt(series, t) ?? fallback;
  return side === "YES" ? p : 1 - p;
}

export interface ShareState { t?: number; pick?: number; stake?: number }

export default function GameBoard({ eventId, positions, compact, share }: { eventId: string; positions?: Position[]; compact?: boolean; share?: ShareState }) {
  const [ctx, setCtx] = useState<GameContext | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const markets = useMemo(() => (positions ?? []).map((p) => p.marketId).join(","), [positions]);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/game/${eventId}${markets ? `?markets=${markets}` : ""}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "failed");
      setCtx(j);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [eventId, markets]);

  useEffect(() => { load(); }, [load]);
  const live = ctx?.game?.status === "in" || ctx?.isLive;
  useEffect(() => {
    if (!live) return;
    const id = setInterval(load, 12000);
    return () => clearInterval(id);
  }, [live, load]);

  if (err && !ctx) return <div className="rounded-2xl border border-line bg-panel p-6 text-mute">Couldn&apos;t load this game: {err}</div>;
  if (!ctx) return <Skeleton />;
  return <Board ctx={ctx} positions={positions} compact={compact} share={share} />;
}

function Skeleton() {
  return (
    <div className="skeleton rounded-2xl border border-line p-6">
      <div className="h-6 w-1/3 rounded bg-panel2" />
      <div className="mt-6 h-56 rounded bg-panel2" />
      <div className="mt-2 text-sm text-dim">Lining up every play with every price move…</div>
    </div>
  );
}

function Board({ ctx, positions, compact, share }: { ctx: GameContext; positions?: Position[]; compact?: boolean; share?: ShareState }) {
  const g = ctx.game;
  const isPost = g?.status === "post";
  const isLive = g?.status === "in" || ctx.isLive;
  const outcomes = useMemo(() => ctx.outcomes.filter((o) => o.series.length > 0), [ctx.outcomes]);
  const now = Math.floor(Date.now() / 1000);
  const allT = outcomes.flatMap((o) => o.series.map((p) => p.t));
  const isPre = !isPost && !isLive;
  const from = isPre ? Math.min(...allT, now) : Math.max(Math.min(...allT, now), (ctx.beginAt || now) - 6 * 60);
  const to = isPost ? Math.max(...allT, from + 60) : Math.max(now, ...allT);

  // ---------- holdings: real positions, or a what-if stake ----------
  const [stake, setStake] = useState(share?.stake ?? 100);
  const [pick, setPick] = useState(share?.pick ?? 0);
  const holdings: Holding[] = useMemo(() => {
    if (positions?.length) {
      return positions.map((p) => ({ key: p.pubkey, marketId: p.marketId, label: p.label, side: p.side, contracts: p.contracts, cost: p.costUsd, position: p }));
    }
    const o = outcomes[pick] ?? outcomes[0];
    if (!o) return [];
    const kickoffPx = priceAt(o.series, ctx.beginAt || from) ?? o.series[0]?.p ?? 0.5;
    return [{ key: "sim", marketId: o.marketId, label: o.label, side: "YES", contracts: stake / Math.max(0.01, kickoffPx), cost: stake }];
  }, [positions, outcomes, pick, stake, ctx.beginAt, from]);

  const focusId = holdings[0]?.marketId ?? outcomes[0]?.marketId;
  const focus: OutcomeView | undefined = ctx.outcomes.find((o) => o.marketId === focusId) ?? outcomes[0];
  const swings: Swing[] = useMemo(() => focus?.swings ?? [], [focus]);

  // ---------- replay head ----------
  const [cursor, setCursor] = useState<number | undefined>(isPost ? (share?.t && share.t > from && share.t <= to ? share.t : from) : undefined);
  const [copied, setCopied] = useState(false);
  const momentUrl = () => {
    const u = new URL(`/g/${ctx.eventId}`, window.location.origin);
    if (moment) u.searchParams.set("t", String(moment.play.t + 1));
    if (!positions?.length) { u.searchParams.set("pick", String(pick)); u.searchParams.set("stake", String(stake)); }
    return u;
  };
  const postMoment = () => {
    if (!moment) return;
    const text = `${moment.play.type || "One play"} just moved ${focus?.label ?? "my position"} ${usd(momentUsd, true)}. Every play, every price move, why.`;
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(momentUrl().toString())}`, "_blank", "noopener");
  };
  const shareMoment = () => {
    const u = momentUrl();
    navigator.clipboard?.writeText(u.toString()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => window.prompt("Copy this link", u.toString()));
  };
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const raf = useRef<number | null>(null);
  const pauseUntil = useRef(0);
  const lastSwingSeen = useRef<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; up: boolean } | null>(null);
  const [alerts, setAlerts] = useState(false);
  useEffect(() => { try { setAlerts(typeof Notification !== "undefined" && Notification.permission === "granted" && localStorage.getItem("sideline-alerts") === "1"); } catch { /* ignore */ } }, []);
  const toggleAlerts = async () => {
    if (alerts) { setAlerts(false); try { localStorage.setItem("sideline-alerts", "0"); } catch {} return; }
    if (typeof Notification === "undefined") return;
    const p = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (p === "granted") { setAlerts(true); try { localStorage.setItem("sideline-alerts", "1"); } catch {} }
  };
  const head = cursor ?? to;

  useEffect(() => {
    if (!playing) return;
    let prev = performance.now();
    const dur = Math.max(1, to - from);
    const step = (t: number) => {
      const dt = (t - prev) / 1000; prev = t;
      if (t < pauseUntil.current) { raf.current = requestAnimationFrame(step); return; }
      setCursor((c) => {
        const cur = c ?? from;
        const next = cur + (dur / 55) * dt * speed; // whole game in ~55s at 1x
        const crossed = swings.find((s) => s.play.t > cur && s.play.t <= next);
        if (crossed) { pauseUntil.current = t + 2300 / speed; return crossed.play.t + 1; }
        if (next >= to) { setPlaying(false); return to; }
        return next;
      });
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [playing, from, to, speed, swings]);

  // current "moment": latest swing at or before head
  const moment = useMemo(() => [...swings].reverse().find((s) => s.play.t <= head + 1), [swings, head]);
  useEffect(() => {
    if (!moment || moment.play.id === lastSwingSeen.current) return;
    const first = lastSwingSeen.current === null && !isPost && cursor === undefined;
    lastSwingSeen.current = moment.play.id;
    if (first) return;
    const up = holdings[0]?.side === "NO" ? moment.delta < 0 : moment.delta > 0;
    setFlash({ id: moment.play.id, up });
    const h = holdings[0];
    const move = h ? (h.side === "YES" ? moment.delta : -moment.delta) : 0;
    const usdMove = h ? move * h.contracts : 0;
    // real money on a live game: every big swing lands in the Alerts inbox (and as a notification if allowed)
    if (isLive && h?.position && Math.abs(move) * 100 >= getState().prefs.swingCents) {
      pushAlert({ id: `swing:${h.position.pubkey}:${moment.play.id}`, t: Date.now(), kind: "swing", usd: usdMove, eventId: ctx.eventId, positionPubkey: h.position.pubkey,
        title: `${usdMove >= 0 ? "+" : "−"}$${Math.abs(usdMove).toFixed(2)} · ${g?.name ?? ctx.title}`, body: `${moment.play.type ? moment.play.type + ": " : ""}${moment.play.text.slice(0, 140)}` }, document.hidden);
    } else if (isLive && alerts && typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
      try { new Notification(`${usdMove >= 0 ? "+" : "−"}$${Math.abs(usdMove).toFixed(2)} · ${g?.name ?? ctx.title}`, { body: moment.play.text.slice(0, 140), icon: "/icon.svg", tag: moment.play.id }); } catch { /* ignore */ }
    }
    const id = setTimeout(() => setFlash(null), 1700);
    return () => clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment, holdings, isPost, cursor]);

  // ---------- money at head ----------
  const valueAt = (t: number) => holdings.reduce((a, h) => {
    const o = ctx.outcomes.find((x) => x.marketId === h.marketId);
    const live = h.position ? (h.side === "YES" ? h.position.markPrice : 1 - h.position.markPrice) : 0.5;
    const yesFallback = h.position?.markPrice ?? 0.5;
    const px = o?.series.length ? youPrice(o.series, t, h.side, yesFallback) : (h.side === "YES" ? live : live);
    return a + h.contracts * px;
  }, 0);
  const costTotal = holdings.reduce((a, h) => a + h.cost, 0);
  const valueNow = valueAt(head);
  const pnl = valueNow - costTotal;

  // play state at head
  const playAtHead: Play | undefined = useMemo(() => [...ctx.plays].reverse().find((p) => p.t <= head), [ctx.plays, head]);
  const score = isPost && cursor !== undefined && cursor < to
    ? { away: playAtHead?.awayScore ?? 0, home: playAtHead?.homeScore ?? 0 }
    : { away: Number(g?.away.score ?? 0), home: Number(g?.home.score ?? 0) };

  const lines: Line[] = outcomes.map((o, i) => ({
    id: o.marketId, label: o.label, color: o.team?.color && i === 0 ? PALETTE[0] : PALETTE[i % PALETTE.length], series: o.series, focus: o.marketId === focus?.marketId,
  }));
  const focusLine = lines.find((l) => l.focus);
  if (focus?.kalshiSeries && focus.kalshiSeries.length > 3 && focusLine) {
    lines.push({ id: "kalshi", label: `Kalshi · ${focus.label}`, color: focusLine.color, series: focus.kalshiSeries, dotted: true });
  }
  // ESPN model as dashed line for the home team, if we can tell which outcome is home
  const homeIdx = outcomes.findIndex((o) => g && (o.team?.abbr?.toLowerCase() === g.home.abbr?.toLowerCase() || g.home.name.toLowerCase().includes(o.label.toLowerCase()) || o.label.toLowerCase().includes(g.home.name.toLowerCase())));
  const wpSeries: PricePoint[] = ctx.plays.filter((p) => p.homeWinProb != null).map((p) => ({ t: p.t, p: p.homeWinProb! }));
  if (homeIdx >= 0 && wpSeries.length > 3) {
    lines.push({ id: "espn", label: "ESPN model", color: "#e9eef3", series: wpSeries, dashed: true });
  }

  const [lines2, setLines2] = useState<Record<string, string>>({});
  // Claude line for the current moment
  useEffect(() => {
    if (!moment || lines2[moment.play.id]) return;
    const body = {
      game: g?.name ?? ctx.title,
      score: `${g?.away.abbr} ${moment.play.awayScore} – ${g?.home.abbr} ${moment.play.homeScore}`,
      clock: `${periodName(ctx.league, moment.play.period)} ${moment.play.clock}`,
      play: moment.play.text,
      holdings: holdings.map((h) => {
        const o = ctx.outcomes.find((x) => x.marketId === h.marketId);
        const s = o?.swings.find((w) => w.play.id === moment.play.id);
        const b = s?.before ?? (o ? priceAt(o.series, moment.play.t - 30) : undefined) ?? 0.5;
        const a = s?.after ?? (o ? priceAt(o.series, moment.play.t + 90) : undefined) ?? b;
        return { label: h.label, side: h.side, contracts: Number(h.contracts.toFixed(2)), before: b, after: a };
      }),
    };
    let cancelled = false;
    fetch("/api/explain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => r.json()).then((j) => { if (!cancelled && j.line) setLines2((m) => ({ ...m, [moment.play.id]: j.line })); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [moment, lines2, holdings, ctx, g]);

  const h0 = holdings[0];
  const momentLine = moment ? (lines2[moment.play.id] ?? fallbackLine(moment, h0?.label ?? focus?.label ?? "", h0?.side ?? "YES", h0?.contracts)) : null;
  const momentUsd = moment && h0 ? ((h0.side === "YES" ? moment.after - moment.before : moment.before - moment.after) * h0.contracts) : 0;

  return (
    <section className={`glass-card rounded-2xl ${flash ? (flash.up ? "flash-up" : "flash-down") : ""}`}>
      {/* scoreboard */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="rounded-md border border-line px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-mute">{LEAGUE_NAME[ctx.league] ?? ctx.league.toUpperCase()}</span>
          {isLive && <span className="flex items-center gap-1.5 text-[12px] font-bold text-down"><span className="live-dot h-2 w-2 rounded-full bg-down" />LIVE</span>}
          {isLive && <button onClick={toggleAlerts} className={`press rounded-md border px-2 py-0.5 text-[11px] ${alerts ? "border-up/50 text-up" : "border-line text-mute hover:text-ink"}`}>{alerts ? "Swing alerts on" : "Alert me on swings"}</button>}
          {isPost && <span className="text-[12px] font-semibold text-amber">{cursor !== undefined && cursor < to ? "REPLAY" : "FINAL"}</span>}
          {!isLive && !isPost && <span className="text-[12px] text-mute">Starts {new Date(ctx.beginAt * 1000).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</span>}
        </div>
        <div className="text-[12px] text-mute num">{g?.status === "in" ? g.detail : isPost && playAtHead && cursor !== undefined && cursor < to ? `${periodName(ctx.league, playAtHead.period)} ${playAtHead.clock}` : g?.detail}</div>
      </header>

      <div className={`grid gap-0 ${compact ? "" : "lg:grid-cols-[1fr_340px]"}`}>
        <div className="min-w-0 p-4 sm:p-5">
          {g ? (
            <div className="flex items-center justify-between gap-4">
              <TeamBlock t={g.away} score={score.away} poss={g.possession === g.away.abbr && isLive} />
              <div className="text-center text-[11px] uppercase tracking-widest text-dim">at</div>
              <TeamBlock t={g.home} score={score.home} right poss={g.possession === g.home.abbr && isLive} />
            </div>
          ) : (
            <h3 className="display text-2xl">{ctx.title}</h3>
          )}

          {holdings.length > 0 && (
            <div className={`mt-3 flex items-baseline justify-between rounded-lg border border-line bg-bg/60 px-3 py-2 ${compact ? "" : "lg:hidden"}`}>
              <span className="text-[11px] uppercase tracking-wider text-mute">{positions?.length ? "Your money" : `$${stake} on ${holdings[0].label}`}</span>
              <span className="num"><b className="text-lg">{usd(valueNow)}</b> <span className={pnl >= 0 ? "text-up" : "text-down"}>{usd(pnl, true)}</span></span>
            </div>
          )}
          <div className="mt-4">
            {outcomes.length ? (
              <PriceChart lines={lines} swings={swings} from={from} to={to} cursor={isPost ? head : undefined} height={compact ? 190 : 250}
                activeSwingId={moment?.play.id}
                onPickSwing={(s) => { setPlaying(false); setCursor(isPost ? s.play.t + 1 : undefined); }}
                kalshi={isPost ? [] : outcomes.map((o, i) => o.kalshi?.last != null ? { color: lines[i].color, p: o.kalshi.yesBid ?? o.kalshi.last, label: "Kalshi" } : null).filter(Boolean) as { color: string; p: number; label: string }[]} />
            ) : (
              <div className="grid h-40 place-items-center rounded-xl border border-dashed border-line text-sm text-dim">Price history starts at kickoff.</div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-mute">
              {lines.map((l) => (
                <span key={l.id} className="flex items-center gap-1.5"><span className="inline-block w-4" style={{ borderTop: `2px ${l.dotted ? "dotted" : l.dashed ? "dashed" : "solid"} ${l.color}`, opacity: l.dashed ? 0.7 : 1 }} />{l.label}{l.id === "espn" ? ` (${g?.home.abbr} win prob.)` : ""}</span>
              ))}
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-up" /><span className="h-2 w-2 rounded-full bg-down" /> plays that moved the price</span>
            </div>
          </div>

          {isPost && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button onClick={() => { if ((cursor ?? from) >= to - 1) setCursor(from); setPlaying((p) => !p); }}
                className="press rounded-full bg-gradient-to-b from-[#ffc56b] to-[#ffad33] px-5 py-2 text-sm font-bold text-bg shadow-[0_0_30px_rgba(255,181,71,.35)]">
                {playing ? "Pause" : (cursor ?? from) >= to - 1 ? "Replay again" : cursor === from ? "▶ Replay this game" : "▶ Resume"}
              </button>
              <input type="range" min={from} max={to} value={head} onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value)); }} className="min-w-40 flex-1 accent-[#ffb547]" />
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded-md border border-line bg-panel2 px-2 py-1 text-xs text-mute">
                <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
              </select>
            </div>
          )}

          {/* the moment */}
          <div className={`mt-4 rounded-xl border p-4 transition ${moment ? (momentUsd >= 0 ? "border-up/40 bg-up/5" : "border-down/40 bg-down/5") : "border-line bg-panel2/50"} ${flash && !flash.up ? "shake" : ""}`}>
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-mute">
              <span>{isPre ? "Kickoff" : isLive ? "Latest play that moved your money" : "What this play did to your money"}</span>
              {moment && <span className="num">{periodName(ctx.league, moment.play.period)} {moment.play.clock}</span>}
            </div>
            {moment ? (
              <div key={moment.play.id} className="rise mt-2">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="text-[15px] font-semibold leading-snug">{moment.play.type || "Play"}</div>
                  <div className={`num text-2xl font-bold ${momentUsd >= 0 ? "text-up" : "text-down"}`}>{usd(momentUsd, true)}</div>
                </div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink/90">{momentLine}</p>
                <div className="mt-2 flex items-center gap-2 text-[11px] text-dim">
                  <span className="rounded bg-panel2 px-1.5 py-0.5">{lines2[moment.play.id] ? "Claude" : "Sideline"}</span>
                  <span className="num">{focus?.label} {cents(moment.before)} → {cents(moment.after)}</span>
                  <button onClick={shareMoment} className="press ml-auto rounded border border-line px-2 py-0.5 text-mute hover:border-amber hover:text-amber">{copied ? "Link copied" : "Share this moment"}</button>
                  <button onClick={postMoment} className="press rounded border border-line px-2 py-0.5 text-mute hover:border-amber hover:text-amber">Post on X</button>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-dim">{isPost ? "Press replay: every play that moved the market will stop the clock." : isPre ? `Sideline goes live at kickoff (${new Date(ctx.beginAt * 1000).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}). Every play that moves your money will show up here with what it did and why.` : "Waiting for the first play that moves the market."}</p>
            )}
          </div>

          {!compact && swings.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 text-[11px] uppercase tracking-wider text-mute">The plays that moved {focus?.label}</div>
              <ol className="divide-y divide-line/70 rounded-xl border border-line">
                {swings.map((s) => {
                  const past = s.play.t <= head + 1;
                  const effect = h0 ? (h0.side === "YES" ? s.delta : -s.delta) * h0.contracts : 0;
                  return (
                    <li key={s.play.id} onClick={() => { setPlaying(false); setCursor(isPost ? s.play.t + 1 : undefined); }}
                      className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px] transition hover:bg-panel2 ${past ? "" : "opacity-35"} ${moment?.play.id === s.play.id ? "bg-panel2" : ""}`}>
                      <span className="num w-16 shrink-0 text-[11px] text-dim">{periodName(ctx.league, s.play.period)} {s.play.clock}</span>
                      <span className="line-clamp-2 min-w-0 flex-1 sm:line-clamp-1">{s.play.text}</span>
                      <span className={`num shrink-0 font-semibold ${s.delta >= 0 ? "text-up" : "text-down"}`}>{s.delta >= 0 ? "+" : "−"}{Math.abs(Math.round(s.delta * 100))}¢</span>
                      {h0 && <span className={`num hidden w-20 shrink-0 text-right sm:inline ${effect >= 0 ? "text-up" : "text-down"}`}>{usd(effect, true)}</span>}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>

        {/* right rail: your money */}
        <aside className={`border-t border-line p-4 sm:p-5 ${compact ? "" : "lg:border-l lg:border-t-0"}`}>
          <div className="text-[11px] uppercase tracking-wider text-mute">{positions?.length ? "Your positions" : "What if you held"}</div>
          {!positions?.length && outcomes.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <select value={stake} onChange={(e) => setStake(Number(e.target.value))} className="rounded-md border border-line bg-panel2 px-2 py-1.5 num">
                {[25, 100, 500, 1000].map((v) => <option key={v} value={v}>${v}</option>)}
              </select>
              <span className="text-mute">on</span>
              <div className="flex gap-1">
                {outcomes.map((o, i) => (
                  <button key={o.marketId} onClick={() => setPick(i)} className={`press rounded-md border px-2.5 py-1.5 text-sm font-semibold ${i === pick ? "border-amber text-amber" : "border-line text-mute"}`}>{o.label}</button>
                ))}
              </div>
              <span className="text-mute">{isPre ? "at today's price" : "at kickoff"}</span>
            </div>
          )}

          <div className="mt-4 rounded-xl border border-line bg-bg/50 p-4">
            <div className="text-[11px] uppercase tracking-wider text-mute">{isPost && cursor !== undefined && cursor < to ? "Value at this moment" : "Value now"}</div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="num display text-4xl">{usd(valueNow)}</span>
              <span className={`num text-lg font-bold ${pnl >= 0 ? "text-up" : "text-down"}`}>{usd(pnl, true)}</span>
            </div>
            <div className="mt-1 text-[12px] text-mute num">cost {usd(costTotal)}</div>
          </div>

          <div className="mt-3 space-y-3">
            {holdings.map((h) => {
              const o = ctx.outcomes.find((x) => x.marketId === h.marketId);
              const yesNow = o?.series.length ? priceAt(o.series, head) : h.position?.markPrice;
              const you = yesNow == null ? undefined : h.side === "YES" ? yesNow : 1 - yesNow;
              const k = o?.kalshi;
              const replaying = isPost || cursor !== undefined;
              const kHist = o?.kalshiSeries?.length ? priceAt(o.kalshiSeries, head) : undefined;
              const kYesNow = replaying ? kHist : (k?.yesBid ?? k?.last ?? undefined);
              const kYou = kYesNow == null ? null : h.side === "YES" ? kYesNow : 1 - kYesNow;
              const jSell = h.position ? h.position.sellPrice : you;
              const gap = kYou != null && jSell != null ? kYou - jSell : null;
              const espnHome = ctx.plays.filter((p) => p.homeWinProb != null && p.t <= head).at(-1)?.homeWinProb ?? (replaying ? undefined : g?.homeWinProb);
              const isHome = g && o && (o.team?.abbr?.toLowerCase() === g.home.abbr?.toLowerCase() || g.home.name.toLowerCase().includes(o.label.toLowerCase()));
              const espnYou = espnHome != null && o?.type === "moneyline" ? (isHome ? espnHome : 1 - espnHome) : undefined;
              return (
                <div key={h.key} className="rounded-xl border border-line bg-panel2/60 p-3">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold">{h.label} <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${h.side === "YES" ? "bg-up/15 text-up" : "bg-down/15 text-down"}`}>{h.side}</span></div>
                    <div className="num text-sm text-mute">{h.contracts.toFixed(2)} ct</div>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    <Opinion label="Jupiter" sub="Polymarket" v={you} strong />
                    <Opinion label="Kalshi" sub={k ? (replaying ? "price" : "bid") : "no match"} v={kYou ?? undefined} />
                    <Opinion label="ESPN" sub="model" v={espnYou} />
                  </div>
                  {gap != null && Math.abs(gap) >= 0.02 && !isPost && (
                    <p className="mt-2 text-[12px] leading-snug text-amber">
                      Kalshi values this {gap > 0 ? "higher" : "lower"} by {Math.abs(Math.round(gap * 100))}¢. {gap > 0 ? "The market you can exit on is underpricing you right now." : "Your exit on Jupiter beats Kalshi's bid right now."}
                    </p>
                  )}
                  {h.position && !isPost && h.position.status === "open" && <ExitPanel p={h.position} />}
                  {h.position?.claimable && <p className="mt-2 text-[12px] text-up">Won. Claimable on Jupiter.</p>}
                </div>
              );
            })}
          </div>

          {focus && h0 && focus.series.length > 0 && !isPre && (
            <RuleCard series={focus.series} plays={ctx.plays} side={h0.side} contracts={h0.contracts} start={ctx.beginAt || from} head={head}
              isLive={!!isLive} isPost={isPost} position={h0.position} label={`${h0.label} ${h0.side}`} periodName={(n) => periodName(ctx.league, n)} />
          )}

          {isPost && focus && h0 && head >= to - 60 && <Hindsight o={focus} h={h0} from={ctx.beginAt || from} to={to} />}
        </aside>
      </div>
    </section>
  );
}

function Hindsight({ o, h, from, to }: { o: OutcomeView; h: Holding; from: number; to: number }) {
  let best: PricePoint | null = null;
  for (const p of o.series) if (p.t >= from && p.t <= to) {
    const v = h.side === "YES" ? p.p : 1 - p.p;
    if (!best || v > (h.side === "YES" ? best.p : 1 - best.p)) best = p;
  }
  if (!best) return null;
  const v = (h.side === "YES" ? best.p : 1 - best.p) * h.contracts;
  const end = (h.side === "YES" ? o.series.at(-1)!.p : 1 - o.series.at(-1)!.p) * h.contracts;
  if (v - end < 1) return null;
  return (
    <div className="mt-3 rounded-xl border border-amber/30 bg-amber/5 p-3 text-[13px] leading-snug">
      <div className="text-[11px] uppercase tracking-wider text-amber">Best exit you could have taken</div>
      <p className="mt-1">At {new Date(best.t * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} this was worth <b className="num">{usd(v)}</b>. It finished at <b className="num">{usd(end)}</b>. Sideline is built for that moment: see it live, exit in one tap.</p>
    </div>
  );
}

function Opinion({ label, sub, v, strong }: { label: string; sub: string; v?: number | null; strong?: boolean }) {
  return (
    <div className={`rounded-lg border px-1 py-1.5 ${strong ? "border-amber/40" : "border-line"}`}>
      <div className="text-[10px] uppercase tracking-wider text-mute">{label}</div>
      <div className={`num text-lg font-bold ${strong ? "text-ink" : "text-ink/80"}`}>{v == null ? "—" : pct(v)}</div>
      <div className="text-[10px] text-dim">{sub}</div>
    </div>
  );
}

function TeamBlock({ t, score, right, poss }: { t: { name: string; abbr: string; logo?: string; color?: string }; score: number; right?: boolean; poss?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-3 ${right ? "flex-row-reverse text-right" : ""}`}>
      {t.logo ? <img src={t.logo} alt="" className="h-10 w-10 shrink-0 object-contain sm:h-12 sm:w-12" /> : <div className="h-10 w-10 rounded-full" style={{ background: t.color }} />}
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-mute sm:text-base">{t.name}{poss ? " •" : ""}</div>
        <div className="num display text-4xl sm:text-5xl">{score}</div>
      </div>
    </div>
  );
}

function periodName(league: string, n: number) {
  if (["epl", "lal", "ucl", "sea", "bun", "fl1", "mls"].includes(league)) return n === 1 ? "1H" : n === 2 ? "2H" : `P${n}`;
  if (league === "nhl") return `P${n}`;
  if (league === "mlb") return `Inn ${n}`;
  return n > 4 ? "OT" : `Q${n}`;
}
