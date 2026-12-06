"use client";
// Real on-chain trade history for the wallet you watch, straight from Jupiter: every fill, claim and loss with its transaction.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Empty, PageHeader, Stat } from "@/components/ui";
import { useStore } from "@/lib/store";
import { LEAGUE_NAME, cents, short, usd } from "@/lib/fmt";
import type { HistoryRow } from "@/app/api/history/[addr]/route";

const KIND = { buy: ["Bought", "text-ink"], sell: ["Sold", "text-amber"], claim: ["Claimed", "text-up"], lost: ["Lost", "text-down"] } as const;

export default function History() {
  const stored = useStore((s) => s.active);
  const wallets = useStore((s) => s.wallets);
  const [addr, setAddr] = useState<string | null>(null);
  useEffect(() => { setAddr(new URLSearchParams(location.search).get("addr") ?? stored); }, [stored]);
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [next, setNext] = useState<number | null>(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [kind, setKind] = useState<"all" | HistoryRow["kind"]>("all");
  const [sports, setSports] = useState(false);

  const page = useCallback(async (a: string, start: number) => {
    setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/history/${a}?start=${start}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not load history");
      setRows((prev) => (start === 0 ? j.rows : [...(prev ?? []), ...j.rows]));
      setTotal(j.total); setNext(j.hasNext ? j.next : null);
    } catch (e) { setErr((e as Error).message); if (start === 0) setRows([]); }
    setBusy(false);
  }, []);
  useEffect(() => { if (addr) { setRows(null); page(addr, 0); } }, [addr, page]);

  const shown = useMemo(() => (rows ?? []).filter((r) => (kind === "all" || r.kind === kind) && (!sports || r.category === "sports" || / vs\.? /i.test(r.event))), [rows, kind, sports]);
  const stats = useMemo(() => {
    const rs = rows ?? [];
    const realized = rs.reduce((a, r) => a + (r.pnl ?? 0), 0);
    const closed = rs.filter((r) => r.pnl != null && r.kind !== "buy");
    const wins = closed.filter((r) => (r.pnl ?? 0) > 0).length;
    return {
      realized, fees: rs.reduce((a, r) => a + r.fee, 0),
      volume: rs.filter((r) => r.kind === "buy" || r.kind === "sell").reduce((a, r) => a + r.usd, 0),
      winRate: closed.length ? wins / closed.length : null, closed: closed.length,
    };
  }, [rows]);
  const label = wallets.find((w) => w.addr === addr)?.label;

  if (addr === null && !stored) return (<><PageHeader kicker="History" title="Trade history" /><Empty title="No wallet yet" body="Connect or watch a wallet to see every trade it made on Jupiter Prediction." cta={{ href: "/portfolio", label: "Add a wallet" }} /></>);

  return (
    <>
      <PageHeader kicker="History" title={label ? `${label}'s trades` : "Trade history"}
        sub={<>Every fill, claim and loss this wallet made on Jupiter Prediction, read live from Jupiter, each with its Solana transaction. {addr && <span className="num text-dim">{short(addr)}</span>}</>}
        right={wallets.length > 1 ? (
          <select value={addr ?? ""} onChange={(e) => setAddr(e.target.value)} aria-label="Wallet" className="h-10 rounded-lg border border-line bg-panel px-3 text-[13px]">
            {wallets.map((w) => <option key={w.addr} value={w.addr}>{w.label}</option>)}
          </select>
        ) : undefined} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Realized P&L" v={rows ? usd(stats.realized, true) : "…"} tone={stats.realized >= 0 ? "up" : "down"} hint={`over ${rows?.length ?? 0} loaded events`} />
        <Stat label="Win rate" v={stats.winRate == null ? "—" : `${Math.round(stats.winRate * 100)}%`} hint={`${stats.closed} closed`} />
        <Stat label="Volume" v={usd(stats.volume)} />
        <Stat label="Fees paid" v={usd(stats.fees)} />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-1.5">
        {(["all", "buy", "sell", "claim", "lost"] as const).map((k) => (
          <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`press rounded-lg border px-3 py-1.5 text-[13px] ${kind === k ? "border-amber bg-amber/10 text-amber" : "border-line text-mute hover:text-ink"}`}>{k === "all" ? "All" : KIND[k][0]}</button>
        ))}
        <label className="ml-2 flex items-center gap-2 text-[13px] text-mute"><input type="checkbox" checked={sports} onChange={(e) => setSports(e.target.checked)} className="accent-amber" /> Sports only</label>
        <span className="ml-auto text-[12px] text-dim">{total ? `${total.toLocaleString()} events on Jupiter` : ""}</span>
      </div>

      {err && <p className="mt-4 text-down">{err}</p>}
      {rows === null && <div className="skeleton mt-4 h-72 rounded-2xl border border-line" />}
      {rows && !shown.length && !err && <p className="mt-6 text-mute">No trades match.</p>}

      {shown.length > 0 && (
        <div className="glass-card mt-4 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead className="text-left text-[11px] uppercase tracking-wider text-dim">
                <tr className="border-b border-line"><th className="px-4 py-2.5 font-medium">When</th><th className="px-2 font-medium">Action</th><th className="px-2 font-medium">Market</th><th className="px-2 text-right font-medium">Contracts</th><th className="px-2 text-right font-medium">Price</th><th className="px-2 text-right font-medium">Amount</th><th className="px-2 text-right font-medium">P&amp;L</th><th className="px-4 text-right font-medium">Tx</th></tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-3 text-mute">{new Date(r.t * 1000).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</td>
                    <td className={`px-2 font-semibold ${KIND[r.kind][1]}`}>{KIND[r.kind][0]} <span className={`text-[11px] ${r.side === "YES" ? "text-up" : "text-down"}`}>{r.side}</span></td>
                    <td className="max-w-[300px] px-2">
                      {/ vs\.? /i.test(r.event) ? <Link href={`/g/${r.eventId}`} className="block truncate hover:text-amber">{r.event}</Link> : <span className="block truncate">{r.event}</span>}
                      <span className="block truncate text-[12px] text-dim">{r.market}{r.league && LEAGUE_NAME[r.league] ? ` · ${LEAGUE_NAME[r.league]}` : ""}</span>
                    </td>
                    <td className="num px-2 text-right">{r.contracts ? r.contracts.toFixed(2) : "—"}</td>
                    <td className="num px-2 text-right">{r.price != null ? cents(r.price) : "—"}</td>
                    <td className="num px-2 text-right">{r.kind === "lost" ? "—" : usd(r.usd)}</td>
                    <td className={`num px-2 text-right ${r.pnl == null ? "text-dim" : r.pnl >= 0 ? "text-up" : "text-down"}`}>{r.pnl == null ? "—" : usd(r.pnl, true)}</td>
                    <td className="px-4 text-right"><a href={`https://solscan.io/tx/${r.sig}`} target="_blank" rel="noreferrer" className="num text-[12px] text-dim underline decoration-line underline-offset-2 hover:text-mute">{r.sig.slice(0, 6)}…</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {next != null && rows && rows.length > 0 && (
        <div className="mt-4 text-center"><button disabled={busy} onClick={() => addr && page(addr, next)} className="press rounded-xl border border-line px-5 py-2.5 text-sm text-mute hover:text-ink disabled:opacity-50">{busy ? "Loading…" : "Load older trades"}</button></div>
      )}
    </>
  );
}
