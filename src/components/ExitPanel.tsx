"use client";
import { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import type { Position } from "@/lib/types";
import { usd, cents } from "@/lib/fmt";
import { verifyExit, type Verdict } from "@/lib/verify";
import { pushAlert } from "@/lib/store";

type Sim = { ok?: boolean; units?: number | null; slot?: number; ms?: number; failedAt?: string[]; error?: string };

type Built = {
  transaction?: string;
  txMeta?: { blockhash: string; lastValidBlockHeight: number };
  requiredSigners?: string[];
  execution?: { context?: unknown } & Record<string, unknown>;
  order?: { contractsDecimal?: string; minSellPriceUsd?: string | null; orderCostUsd?: string; estimatedTotalFeeUsd?: string; positionPubkey?: string };
  error?: string;
};

const b64ToBytes = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const bytesToB64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));

export default function ExitPanel({ p, onDone, auto }: { p: Position; onDone?: () => void; auto?: boolean }) {
  const wallet = useWallet();
  const [built, setBuilt] = useState<Built | null>(null);
  const [state, setState] = useState<"idle" | "building" | "ready" | "signing" | "sent" | "error">("idle");
  const [sig, setSig] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [sim, setSim] = useState<Sim | null>(null);
  const isOwner = wallet.publicKey?.toBase58() === p.owner;

  async function build() {
    setState("building"); setErr(null);
    const r = await fetch("/api/exit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner: p.owner, positionPubkey: p.pubkey }) });
    const j = (await r.json()) as Built;
    if (!r.ok || !j.transaction) { setErr(j.error || "Could not build the exit"); setState("error"); return; }
    let v: Verdict | null = null;
    try { v = verifyExit(j.transaction, { owner: p.owner, positionPubkey: p.pubkey, blockhash: j.txMeta?.blockhash }); } catch (e) { setErr(`Could not decode Jupiter's transaction: ${(e as Error).message}`); setState("error"); return; }
    setVerdict(v); setSim(null); setBuilt(j); setState("ready");
    fetch("/api/simulate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transaction: j.transaction }) })
      .then((r) => r.json()).then(setSim).catch(() => setSim({ error: "simulation unavailable" }));
  }

  const autoed = useRef(false);
  useEffect(() => { if (auto && !autoed.current && p.sellPrice > 0.001) { autoed.current = true; build(); } });

  async function sign() {
    if (!built?.transaction || !wallet.signTransaction) return;
    try {
      setState("signing");
      const tx = VersionedTransaction.deserialize(b64ToBytes(built.transaction));
      const signed = await wallet.signTransaction(tx);
      const r = await fetch("/api/execute", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ signedTransaction: bytesToB64(signed.serialize()), context: built.execution?.context }) });
      const j = await r.json();
      if (!r.ok || j.error) throw new Error(j.error || "Execution failed");
      setSig(j.signature ?? null); setState("sent");
      pushAlert({ id: `exit:${p.pubkey}:${j.signature ?? Date.now()}`, t: Date.now(), kind: "exit", sig: j.signature, eventId: p.eventId, positionPubkey: p.pubkey, usd: proceeds,
        title: `Exit sent · ${p.label} ${p.side}`, body: `Sold ${p.contracts.toFixed(2)} contracts near ${cents(p.sellPrice)} through Jupiter.` }, false);
      onDone?.();
    } catch (e) { setErr((e as Error).message); setState("error"); }
  }

  const proceeds = p.contracts * p.sellPrice;
  const minPx = built?.order?.minSellPriceUsd ? Number(built.order.minSellPriceUsd) / 1e6 : null;
  const fee = built?.order?.estimatedTotalFeeUsd ? Number(built.order.estimatedTotalFeeUsd) / 1e6 : null;

  return (
    <div className="mt-3 rounded-xl border border-line bg-bg/60 p-3">
      {state === "idle" && p.sellPrice <= 0.001 && (
        <div className="text-[13px] text-mute">No bids right now: this side is worth about $0, so there is nothing to exit. It settles when the game ends.</div>
      )}
      {state === "idle" && p.sellPrice > 0.001 && (
        <button onClick={build} className="press w-full rounded-lg bg-ink px-3 py-2.5 text-sm font-bold text-bg transition hover:bg-amber">
          Exit now · sell {p.contracts.toFixed(2)} @ {cents(p.sellPrice)} ≈ {usd(proceeds)}
        </button>
      )}
      {state === "building" && <div className="text-sm text-mute">Building the Solana transaction on Jupiter…</div>}
      {(state === "ready" || state === "signing") && built && (
        <div className="rise space-y-2 text-sm">
          <div className="flex items-center gap-2 text-up"><span className="h-2 w-2 rounded-full bg-up" /> Real exit transaction ready</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] num text-mute">
            <span>Sell</span><span className="text-ink">{built.order?.contractsDecimal ?? p.contracts} {p.side} contracts</span>
            <span>Min price</span><span className="text-ink">{minPx != null ? cents(minPx) : cents(p.sellPrice)}</span>
            <span>Est. fees</span><span className="text-ink">{fee != null ? usd(fee) : "—"}</span>
            <span>Signer</span><span className="truncate text-ink">{built.requiredSigners?.[0]?.slice(0, 10)}…</span>
            <span>Blockhash</span><span className="truncate text-ink">{built.txMeta?.blockhash.slice(0, 12)}…</span>
            <span>Size</span><span className="text-ink">{Math.round((built.transaction!.length * 3) / 4)} bytes</span>
          </div>
          {verdict && (
            <div className="rounded-lg border border-line bg-panel/60 p-2.5">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-mute">
                <span>Checked before you sign</span>
                <span className={verdict.ok && sim?.ok !== false ? "text-up" : "text-down"}>{verdict.checks.filter((c) => c.ok).length + (sim?.ok ? 1 : 0)}/{verdict.checks.length + 1} passed</span>
              </div>
              <ul className="mt-1.5 space-y-1 text-[12px]">
                {verdict.checks.map((c) => (
                  <li key={c.id} className="flex gap-2"><span className={c.ok ? "text-up" : "text-down"}>{c.ok ? "✓" : "✕"}</span><span className="min-w-0"><span className="text-ink">{c.label}</span> <span className="num text-dim">· {c.detail}</span></span></li>
                ))}
                <li className="flex gap-2">
                  <span className={sim == null ? "text-dim" : sim.ok ? "text-up" : "text-down"}>{sim == null ? "…" : sim.ok ? "✓" : "✕"}</span>
                  <span className="min-w-0"><span className="text-ink">Mainnet dry run passes</span> <span className="num text-dim">· {sim == null ? "simulating…" : sim.ok ? `${sim.units?.toLocaleString()} CU, ${sim.ms} ms` : sim.error ?? sim.failedAt?.join(" ") ?? "rejected"}</span></span>
                </li>
              </ul>
            </div>
          )}
          {isOwner ? (
            <button disabled={state === "signing" || !verdict?.ok || sim?.ok === false} onClick={sign} className="press w-full rounded-lg bg-up shadow-[0_10px_30px_-12px_rgba(49,227,160,.7)] px-3 py-2.5 text-sm font-bold text-bg disabled:opacity-60">
              {state === "signing" ? "Waiting for your wallet…" : "Sign & exit"}
            </button>
          ) : (
            <p className="text-[12px] leading-snug text-mute">
              Only the owner can sign. Connect this wallet to send it; nothing moves until they do.
            </p>
          )}
        </div>
      )}
      {state === "sent" && (
        <div className="rise text-sm text-up">Exit sent.{" "}
          {sig && <a className="underline" target="_blank" href={`https://solscan.io/tx/${sig}`}>View on Solscan</a>}
        </div>
      )}
      {state === "error" && (
        <div className="text-sm text-down">{err} <button className="ml-2 underline text-mute" onClick={() => setState("idle")}>retry</button></div>
      )}
    </div>
  );
}
