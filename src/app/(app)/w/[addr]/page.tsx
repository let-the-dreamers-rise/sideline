"use client";
import { Fragment, use, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import GameBoard from "@/components/GameBoard";
import ExitPanel from "@/components/ExitPanel";
import { Stat, Empty } from "@/components/ui";
import type { Position } from "@/lib/types";
import { LEAGUE_NAME, cents, kickoff, short, usd } from "@/lib/fmt";
import { usePositionStream } from "@/lib/onchain";
import { type ExitRule } from "@/lib/rules";
import { renameWallet, ruleFor, useStore, watch, type State } from "@/lib/store";

type Group = { eventId: string; title: string; beginAt: number; league?: string; isLive: boolean; positions: Position[] };
type WalletResp = { owner: string; games: Group[]; error?: string };

const isGame = (g: Group) => / vs\.? /i.test(g.title) && !!g.league;

export default function WalletPage({ params }: { params: Promise<{ addr: string }> }) {
  const { addr } = use(params);
  const router = useRouter();
  const [data, setData] = useState<WalletResp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [showAll, setAll] = useState(false);

  useEffect(() => {
    if (addr !== "demo") return;
    fetch("/api/demo-wallet").then((r) => r.json()).then((j) => { if (!j.owner) return setErr("No live sports wallet found right now."); watch(j.owner, "Live demo wallet"); router.replace(`/w/${j.owner}`); }).catch(() => setErr("Could not find a demo wallet."));
  }, [addr, router]);
  const known = useStore((s) => s.wallets.find((w) => w.addr === addr));
  const state = useStore((s) => s);
  const [tab, setTab] = useState<"game" | "all" | "settled">("game");
  const [exiting, setExiting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (addr === "demo") return;
    const r = await fetch(`/api/wallet/${addr}`);
    const j = (await r.json()) as WalletResp;
    if (!r.ok) { setErr(j.error || "Could not read this wallet"); return; }
    setData(j);
    watch(addr);
  }, [addr]);
  useEffect(() => { load(); const id = setInterval(load, 15000); return () => clearInterval(id); }, [load]);
  // Solana pushes every change to this wallet's position accounts; refresh the moment one lands.
  const chain = usePositionStream(addr === "demo" ? null : addr, load);

  const settled = useMemo(() => (data?.games ?? []).flatMap((g) => g.positions).filter((p) => p.status !== "open" || p.claimable), [data]);
  const open = useMemo(() => (data?.games ?? []).map((g) => ({ ...g, positions: g.positions.filter((p) => p.status === "open" || p.claimable) })).filter((g) => g.positions.length), [data]);
  const games = open.filter(isGame);
  const other = open.filter((g) => !isGame(g));
  const all = open.flatMap((g) => g.positions);
  const value = all.reduce((a, p) => a + p.valueUsd, 0);
  const pnl = all.reduce((a, p) => a + p.pnlUsd, 0);
  const liveCount = games.filter((g) => g.isLive).length;
  const current = sel ?? games[0]?.eventId ?? null;

  // discovery: upcoming games in the leagues and for the teams this wallet follows
  const [slate, setSlate] = useState<{ upcoming: { eventId: string; title: string; league: string; beginAt: number; outcomes: { label: string; price?: number }[] }[] } | null>(null);
  useEffect(() => { fetch("/api/slate").then((r) => r.json()).then(setSlate).catch(() => undefined); }, []);
  const discover = useMemo(() => {
    if (!slate?.upcoming || !data) return [];
    const held = new Set((data.games ?? []).map((g) => g.eventId));
    const leagues = new Set((data.games ?? []).map((g) => g.league).filter(Boolean));
    const teams = (data.games ?? []).flatMap((g) => g.title.split(/\s+vs\.?\s+/i)).map((t) => t.replace(/\b(FC|CF|AFC)\b/g, "").trim().toLowerCase()).filter((t) => t.length > 2);
    return slate.upcoming
      .filter((e) => !held.has(e.eventId) && leagues.has(e.league))
      .map((e) => ({ ...e, team: teams.find((t) => e.title.toLowerCase().includes(t)) }))
      .sort((a, b) => Number(!!b.team) - Number(!!a.team) || a.beginAt - b.beginAt)
      .slice(0, 8);
  }, [slate, data]);

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber">Portfolio</div>
          <h1 className="display mt-1 text-3xl sm:text-4xl">{addr === "demo" ? "Finding a live wallet…" : known?.label ?? short(addr)}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
            {addr !== "demo" && <span className="num text-dim">{short(addr)}</span>}
            {known && <button className="text-dim underline decoration-line underline-offset-4 hover:text-mute" onClick={() => { const n = prompt("Name this wallet", known.label); if (n?.trim()) renameWallet(addr, n.trim()); }}>rename</button>}
            <a className="text-dim underline decoration-line underline-offset-4 hover:text-mute" target="_blank" rel="noreferrer" href={`https://solscan.io/account/${addr}`}>Solscan</a>
            <Link className="text-dim underline decoration-line underline-offset-4 hover:text-mute" href={`/history?addr=${addr}`}>trade history</Link>
            {chain.status !== "off" && (
              <span className="flex items-center gap-1.5 text-mute" title="Solana RPC programSubscribe on the Jupiter prediction program, filtered to this wallet's position accounts">
                <span className={`h-1.5 w-1.5 rounded-full ${chain.status === "live" ? "live-dot bg-up" : "bg-amber"}`} />
                {chain.status === "live" ? "Streaming from Solana" : "Connecting to Solana…"}
                {chain.lastSlot ? <span className="num text-ink">· slot {chain.lastSlot.toLocaleString("en-US")}</span> : null}
              </span>
            )}
          </div>
        </div>
      </section>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Open value" v={usd(value)} />
        <Stat label="Unrealized P&L" v={usd(pnl, true)} tone={pnl >= 0 ? "up" : "down"} />
        <Stat label="Open positions" v={String(all.length)} hint={`${games.reduce((a, g) => a + g.positions.length, 0)} on games`} />
        <Stat label="Live games" v={String(liveCount)} hint={liveCount ? "exit rules watching" : "none right now"} />
      </div>

      {data && (
        <div className="mt-6 flex gap-1 border-b border-line" role="tablist">
          {([["game", `Game day${games.length ? ` · ${games.length}` : ""}`], ["all", `All positions · ${all.length}`], ["settled", `Settled · ${settled.length}`]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-semibold ${tab === k ? "border-amber text-ink" : "border-transparent text-mute hover:text-ink"}`}>{l}</button>
          ))}
        </div>
      )}

      {err && <div className="mt-8 rounded-xl border border-line bg-panel p-5 text-mute">{err}</div>}
      {!data && !err && <div className="mt-8 h-72 animate-pulse rounded-2xl border border-line bg-panel" />}

      {tab === "game" && data && games.length === 0 && (
        <div className="mt-6"><Empty title="No open game positions" body={<>This wallet holds no open sports positions right now. Its other positions are under All positions. You can also follow the <Link className="underline" href="/w/demo">live demo wallet</Link> or replay a finished game from Today.</>} cta={{ href: "/app", label: "See today's games" }} /></div>
      )}

      {tab === "all" && data && (
        <PositionTable rows={all} empty="No open positions." state={state} exiting={exiting} setExiting={setExiting} onDone={load} />
      )}
      {tab === "settled" && data && (
        <PositionTable rows={settled} empty="Nothing settled or claimable in this wallet yet." state={state} settled />
      )}

      {tab === "game" && games.length > 0 && (
        <>
          <div className="mt-8 flex gap-2 overflow-x-auto pb-1">
            {games.length > 1 && (
              <button onClick={() => setAll((v: boolean) => !v)}
                className={`w-40 shrink-0 rounded-xl border p-3 text-left transition ${showAll ? "border-amber bg-panel2" : "border-line bg-panel hover:border-amber/50"}`}>
                <div className="text-[11px] uppercase tracking-wider text-amber">Game day</div>
                <div className="mt-1 font-semibold">All {games.length} games</div>
                <div className="mt-1 text-[12px] text-mute">every board at once</div>
              </button>
            )}
            {games.map((g) => {
              const v = g.positions.reduce((a, p) => a + p.valueUsd, 0);
              const pl = g.positions.reduce((a, p) => a + p.pnlUsd, 0);
              return (
                <button key={g.eventId} onClick={() => { setSel(g.eventId); setAll(false); }}
                  className={`w-60 shrink-0 rounded-xl border p-3 text-left transition ${g.eventId === current && !showAll ? "border-amber bg-panel2" : "border-line bg-panel hover:border-amber/50"}`}>
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-mute">
                    <span>{LEAGUE_NAME[g.league ?? ""] ?? g.league}</span>
                    {g.isLive ? <span className="flex items-center gap-1 text-down"><span className="live-dot h-1.5 w-1.5 rounded-full bg-down" />live</span> : <span>{kickoff(g.beginAt)}</span>}
                  </div>
                  <div className="mt-1 line-clamp-1 font-semibold">{g.title}</div>
                  <div className="mt-1 flex justify-between text-[13px] num"><span>{usd(v)}</span><span className={pl >= 0 ? "text-up" : "text-down"}>{usd(pl, true)}</span></div>
                </button>
              );
            })}
          </div>
          {showAll && (
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {games.map((g) => <GameBoard key={"all" + g.eventId} eventId={g.eventId} positions={g.positions} compact />)}
            </div>
          )}
          {current && !showAll && (
            <div className="mt-4">
              <GameBoard key={current} eventId={current} positions={games.find((g) => g.eventId === current)!.positions} />
            </div>
          )}
        </>
      )}

      {tab === "game" && discover.length > 0 && (
        <section className="mt-10">
          <h2 className="display text-xl">Next up for this wallet</h2>
          <p className="mt-1 text-sm text-mute">Upcoming games in the leagues and for the teams it already follows.</p>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
            {discover.map((e) => (
              <Link key={e.eventId} href={`/g/${e.eventId}`} className="w-64 shrink-0 rounded-xl border border-line bg-panel p-3 hover:border-amber/60">
                <div className="flex justify-between text-[11px] uppercase tracking-wider text-mute"><span>{LEAGUE_NAME[e.league] ?? e.league}</span><span>{kickoff(e.beginAt)}</span></div>
                <div className="mt-1 line-clamp-1 font-semibold">{e.title}</div>
                {e.team && <div className="mt-1 text-[11px] text-amber">You follow {e.team.replace(/\b\w/g, (c) => c.toUpperCase())}</div>}
                <div className="mt-2 flex gap-2">{e.outcomes.slice(0, 3).map((o) => <span key={o.label} className="rounded-md bg-panel2 px-2 py-1 text-[12px] num"><span className="text-mute">{o.label.split(" ").at(-1)}</span> {o.price != null ? Math.round(o.price * 100) + "¢" : "—"}</span>)}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {tab === "game" && other.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[11px] uppercase tracking-wider text-mute">Other positions in this wallet</h2>
          <div className="mt-2 divide-y divide-line rounded-xl border border-line bg-panel">
            {other.flatMap((g) => g.positions).map((p) => (
              <div key={p.pubkey} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{p.eventTitle} · <span className="text-mute">{p.label} {p.side}</span></span>
                <span className="num">{usd(p.valueUsd)}</span>
                <span className={`num w-20 text-right ${p.pnlUsd >= 0 ? "text-up" : "text-down"}`}>{usd(p.pnlUsd, true)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function PositionTable({ rows, empty, state, settled, exiting, setExiting, onDone }: {
  rows: Position[]; empty: string; state: State; settled?: boolean;
  exiting?: string | null; setExiting?: (k: string | null) => void; onDone?: () => void;
}) {
  if (!rows.length) return <p className="mt-6 text-mute">{empty}</p>;
  return (
    <div className="glass-card mt-4 overflow-hidden rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead className="text-left text-[11px] uppercase tracking-wider text-dim">
            <tr className="border-b border-line">
              <th className="px-4 py-2.5 font-medium">Market</th><th className="px-2 font-medium">Side</th>
              <th className="px-2 text-right font-medium">Contracts</th><th className="px-2 text-right font-medium">Avg</th>
              <th className="px-2 text-right font-medium">{settled ? "Result" : "Bid"}</th><th className="px-2 text-right font-medium">Value</th>
              <th className="px-2 text-right font-medium">P&amp;L</th>{!settled && <th className="px-2 font-medium">Exit rule</th>}<th className="px-4" />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const r = ruleFor(state, p.pubkey);
              const isGame = / vs\.? /i.test(p.eventTitle);
              return (
                <Fragment key={p.pubkey}>
                  <tr className="border-b border-line/60 last:border-0 hover:bg-white/[0.02]">
                    <td className="max-w-[280px] px-4 py-3">
                      <div className="truncate font-semibold">{p.eventTitle}</div>
                      <div className="truncate text-[12px] text-mute">{p.label}{p.isLive && <span className="ml-2 text-down">● live</span>}</div>
                    </td>
                    <td className="px-2"><span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${p.side === "YES" ? "bg-up/15 text-up" : "bg-down/15 text-down"}`}>{p.side}</span></td>
                    <td className="num px-2 text-right">{p.contracts.toFixed(2)}</td>
                    <td className="num px-2 text-right">{cents(p.avgPrice)}</td>
                    <td className="num px-2 text-right">{settled ? (p.claimable ? <span className="text-up">claimable</span> : p.result ?? p.status) : cents(p.sellPrice)}</td>
                    <td className="num px-2 text-right">{usd(settled && p.claimable ? p.payoutUsd || p.valueUsd : p.valueUsd)}</td>
                    <td className={`num px-2 text-right ${p.pnlUsd >= 0 ? "text-up" : "text-down"}`}>{usd(p.pnlUsd, true)}</td>
                    {!settled && <td className="px-2 text-[12px]">{isGame ? (r ? <Link href="/rules" className="text-up hover:underline">{shortRule(r)}</Link> : <Link href="/rules" className="text-dim hover:underline">off</Link>) : <span className="text-dim">games only</span>}</td>}
                    <td className="whitespace-nowrap px-4 text-right">
                      {isGame && <Link href={`/g/${p.eventId}`} className="press mr-2 inline-block rounded-md border border-line px-2 py-1 text-[12px] text-mute hover:text-ink">Game room</Link>}
                      {!settled && setExiting && <button onClick={() => setExiting(exiting === p.pubkey ? null : p.pubkey)} className={`press rounded-md border px-2 py-1 text-[12px] ${exiting === p.pubkey ? "border-amber text-amber" : "border-line text-mute hover:text-ink"}`}>Exit</button>}
                      {settled && <a href={`https://solscan.io/account/${p.pubkey}`} target="_blank" rel="noreferrer" className="text-[12px] text-dim underline">account</a>}
                    </td>
                  </tr>
                  {exiting === p.pubkey && (
                    <tr><td colSpan={9} className="px-4 pb-4"><ExitPanel p={p} onDone={onDone} /></td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const shortRule = (r: ExitRule) => (r.kind === "floor" ? `stop < ${Math.round(r.value * 100)}¢` : r.kind === "lock" ? `take ≥ ${Math.round(r.value * 100)}¢` : `bail −${Math.round(r.value * 100)}¢/play`);
