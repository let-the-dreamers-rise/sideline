"use client";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import GameBoard from "@/components/GameBoard";
import { Nav, Footer } from "@/components/Chrome";
import type { Position } from "@/lib/types";
import { LEAGUE_NAME, kickoff, short, usd } from "@/lib/fmt";
import { usePositionStream } from "@/lib/onchain";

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
    fetch("/api/demo-wallet").then((r) => r.json()).then((j) => j.owner ? router.replace(`/w/${j.owner}`) : setErr("No live sports wallet found right now.")).catch(() => setErr("Could not find a demo wallet."));
  }, [addr, router]);

  const load = useCallback(async () => {
    if (addr === "demo") return;
    const r = await fetch(`/api/wallet/${addr}`);
    const j = (await r.json()) as WalletResp;
    if (!r.ok) { setErr(j.error || "Could not read this wallet"); return; }
    setData(j);
  }, [addr]);
  useEffect(() => { load(); const id = setInterval(load, 15000); return () => clearInterval(id); }, [load]);
  // Solana pushes every change to this wallet's position accounts; refresh the moment one lands.
  const chain = usePositionStream(addr === "demo" ? null : addr, load);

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
    <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <Nav />
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[12px] uppercase tracking-[0.2em] text-amber">Game day for</div>
          <h1 className="display mt-1 text-3xl sm:text-4xl">{addr === "demo" ? "finding a live wallet…" : short(addr)}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
            <a className="text-dim underline decoration-line underline-offset-4" target="_blank" href={`https://solscan.io/account/${addr}`}>view on Solscan</a>
            {chain.status !== "off" && (
              <span className="flex items-center gap-1.5 text-mute" title="Solana RPC programSubscribe on the Jupiter prediction program, filtered to this wallet's position accounts">
                <span className={`h-1.5 w-1.5 rounded-full ${chain.status === "live" ? "live-dot bg-up" : "bg-amber"}`} />
                {chain.status === "live" ? "Streaming position accounts from Solana" : "Connecting to Solana…"}
                {chain.lastSlot ? <span className="num text-ink">· change at slot {chain.lastSlot.toLocaleString("en-US")}</span> : null}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-6">
          <Stat label="Open value" v={usd(value)} />
          <Stat label="Unrealized P&L" v={usd(pnl, true)} tone={pnl >= 0 ? "up" : "down"} />
          <Stat label="Live games" v={String(liveCount)} />
          <WalletMultiButton />
        </div>
      </section>

      {err && <div className="mt-8 rounded-xl border border-line bg-panel p-5 text-mute">{err}</div>}
      {!data && !err && <div className="mt-8 h-72 animate-pulse rounded-2xl border border-line bg-panel" />}

      {data && games.length === 0 && (
        <div className="mt-8 rounded-2xl border border-line bg-panel p-6">
          <div className="display text-xl">No open game positions in this wallet.</div>
          <p className="mt-2 text-mute">Sideline reads Polymarket positions held on Solana through Jupiter. Try the <Link className="underline" href="/w/demo">live demo wallet</Link> or replay a game from the home page.</p>
        </div>
      )}

      {games.length > 0 && (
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

      {discover.length > 0 && (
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

      {other.length > 0 && (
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
      <Footer />
    </main>
  );
}

function Stat({ label, v, tone }: { label: string; v: string; tone?: "up" | "down" }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-mute">{label}</div>
      <div className={`num text-xl font-bold ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : ""}`}>{v}</div>
    </div>
  );
}
