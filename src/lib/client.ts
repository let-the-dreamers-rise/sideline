"use client";
// One shared, short-lived cache for wallet reads so moving between pages doesn't re-ask Jupiter (keyless limit is 0.5 req/s).
import type { Position } from "./types";

export type WalletGroup = { eventId: string; title: string; beginAt: number; league?: string; isLive: boolean; positions: Position[] };
export type WalletResp = { owner: string; games: WalletGroup[]; error?: string };

const cache = new Map<string, { at: number; p: Promise<WalletResp> }>();

export function getWallet(addr: string, maxAgeMs = 10_000): Promise<WalletResp> {
  const hit = cache.get(addr);
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.p;
  const p = fetch(`/api/wallet/${addr}`).then(async (r) => {
    const j = (await r.json()) as WalletResp;
    if (!r.ok || j.error) throw new Error(j.error || "Could not read this wallet");
    return j;
  });
  cache.set(addr, { at: Date.now(), p });
  p.catch(() => cache.delete(addr));
  return p;
}

export const isGameTitle = (t: string) => / vs\.? /i.test(t);
