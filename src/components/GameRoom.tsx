"use client";
// Game page inside the app: if the wallet you're watching holds this game, the board shows your money.
import { useEffect, useState } from "react";
import Link from "next/link";
import GameBoard from "./GameBoard";
import type { Position } from "@/lib/types";
import { useStore } from "@/lib/store";
import { getWallet } from "@/lib/client";

type Share = { t?: number; pick?: number; stake?: number };

export default function GameRoom({ eventId, share }: { eventId: string; share: Share }) {
  const active = useStore((s) => s.active);
  const [mine, setMine] = useState<Position[] | null>(null);
  useEffect(() => {
    if (!active) { setMine([]); return; }
    let live = true;
    const load = (first: boolean) =>
      getWallet(active)
        .then((j) => live && setMine(j.games.find((g) => g.eventId === eventId)?.positions.filter((p) => p.status === "open") ?? []))
        .catch(() => live && first && setMine([]));
    load(true);
    // keep the bid (and so the exit price) fresh while the game moves
    const id = setInterval(() => load(false), 30000);
    return () => { live = false; clearInterval(id); };
  }, [active, eventId]);
  return (
    <>
      <div className="mb-4 flex items-center gap-2 text-[13px] text-mute">
        <Link href="/app" className="hover:text-ink">Today</Link><span className="text-dim">/</span><span className="text-ink">Game room</span>
        {!!mine?.length && <span className="ml-auto rounded-full border border-up/40 px-2.5 py-0.5 text-[12px] text-up">You hold {mine.length} position{mine.length > 1 ? "s" : ""} here</span>}
      </div>
      {mine === null ? <div className="skeleton h-96 rounded-2xl border border-line" /> : <GameBoard key={mine.length} eventId={eventId} positions={mine.length ? mine : undefined} share={share} />}
    </>
  );
}
