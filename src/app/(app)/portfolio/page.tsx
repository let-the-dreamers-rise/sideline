"use client";
// Portfolio entry: go straight to the wallet you watch, or pick one to start with.
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { PublicKey } from "@solana/web3.js";
import { PageHeader } from "@/components/ui";
import { useStore, watch } from "@/lib/store";
import { short } from "@/lib/fmt";

export default function Portfolio() {
  const router = useRouter();
  const wallets = useStore((s) => s.wallets);
  const [addr, setAddr] = useState("");
  const [label, setLabel] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const a = addr.trim();
    try { new PublicKey(a); } catch { setErr("That is not a Solana address."); return; }
    watch(a, label.trim() || undefined);
    router.push(`/w/${a}`);
  };

  return (
    <>
      <PageHeader kicker="Portfolio" title="Watch a wallet" sub="Sideline reads Polymarket positions held on Solana through Jupiter. Connect your own wallet to exit with one signature, or watch any public wallet read-only." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[11px] uppercase tracking-wider text-amber">Your wallet</div>
          <p className="mt-2 text-[14px] text-mute">Phantom, Solflare, Backpack and Jupiter Wallet are detected automatically. Sideline never moves funds; you sign every exit.</p>
          <div className="mt-4"><WalletMultiButton /></div>
        </div>
        <form onSubmit={add} className="glass-card rounded-2xl p-5">
          <div className="text-[11px] uppercase tracking-wider text-amber">Any public wallet</div>
          <input value={addr} onChange={(e) => { setAddr(e.target.value); setErr(null); }} placeholder="Solana address" aria-label="Solana address"
            className="num mt-3 h-11 w-full rounded-xl border border-line bg-panel/80 px-3 text-[13px] placeholder:text-dim focus:border-amber" />
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name (optional), e.g. Sharp from X" aria-label="Wallet name"
            className="mt-2 h-11 w-full rounded-xl border border-line bg-panel/80 px-3 text-[14px] placeholder:text-dim focus:border-amber" />
          {err && <p className="mt-2 text-[12px] text-down">{err}</p>}
          <button className="press mt-3 h-11 w-full rounded-xl bg-gradient-to-b from-[#ffc56b] to-[#ffad33] text-sm font-bold text-bg">Watch wallet</button>
        </form>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[11px] uppercase tracking-wider text-amber">A live wallet</div>
          <p className="mt-2 text-[14px] text-mute">Sideline finds a real trader holding a game right now on Jupiter, so you can see the app on live money.</p>
          <Link href="/w/demo" className="press mt-4 inline-block rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:border-amber/50">Follow a live wallet</Link>
        </div>
      </div>

      {wallets.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[11px] uppercase tracking-wider text-mute">Wallets you watch</h2>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {wallets.map((w) => (
              <Link key={w.addr} href={`/w/${w.addr}`} className="glass-card spot press flex items-center justify-between rounded-xl px-4 py-3 hover:border-amber/50">
                <span className="font-semibold">{w.label}</span><span className="num text-[12px] text-dim">{short(w.addr)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
