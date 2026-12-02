"use client";
// Browser side of the live position stream (see /api/stream/[addr]): any buy, sell, settle or claim on one of
// this wallet's position accounts arrives from Solana within a slot or two, and the page refreshes at once.
import { useEffect, useRef, useState } from "react";

export type ChainState = { status: "off" | "connecting" | "live"; lastSlot?: number; lastAt?: number; events: number };

export function usePositionStream(owner: string | null, onChange: () => void): ChainState {
  const [st, setSt] = useState<ChainState>({ status: "off", events: 0 });
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    if (!owner || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(owner) || typeof EventSource === "undefined") return;
    setSt((s) => ({ ...s, status: "connecting" }));
    const es = new EventSource(`/api/stream/${owner}`);
    let debounce: ReturnType<typeof setTimeout> | undefined;
    es.addEventListener("live", () => setSt((s) => ({ ...s, status: "live" })));
    es.addEventListener("down", () => setSt((s) => ({ ...s, status: "connecting" })));
    es.addEventListener("change", (e) => {
      let slot: number | undefined;
      try { slot = JSON.parse((e as MessageEvent).data).slot; } catch {}
      setSt((s) => ({ status: "live", lastSlot: slot, lastAt: Date.now(), events: s.events + 1 }));
      clearTimeout(debounce);
      debounce = setTimeout(() => cb.current(), 1500); // give Jupiter's indexer a moment to catch up with the chain
    });
    es.onerror = () => setSt((s) => (s.status === "live" ? s : { ...s, status: "connecting" }));
    return () => { clearTimeout(debounce); es.close(); };
  }, [owner]);
  return st;
}
