"use client";
import { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import type { Position } from "@/lib/types";
import { usd, cents } from "@/lib/fmt";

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
  const isOwner = wallet.publicKey?.toBase58() === p.owner;

  async function build() {
    setState("building"); setErr(null);
    const r = await fetch("/api/exit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner: p.owner, positionPubkey: p.pubkey }) });
    const j = (await r.json()) as Built;
    if (!r.ok || !j.transaction) { setErr(j.error || "Could not build the exit"); setState("error"); return; }
    setBuilt(j); setState("ready");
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
      setSig(j.signature ?? null); setState("sent"); onDone?.();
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
          {isOwner ? (
            <button disabled={state === "signing"} onClick={sign} className="press w-full rounded-lg bg-up shadow-[0_10px_30px_-12px_rgba(49,227,160,.7)] px-3 py-2.5 text-sm font-bold text-bg disabled:opacity-60">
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
