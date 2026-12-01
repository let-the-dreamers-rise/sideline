import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { getPositions } from "@/lib/jup";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  try { new PublicKey(addr); } catch { return NextResponse.json({ error: "Not a Solana address" }, { status: 400 }); }
  try {
    const { positions, summary } = await getPositions(addr);
    const groups = new Map<string, { eventId: string; title: string; beginAt: number; league?: string; isLive: boolean; positions: typeof positions }>();
    for (const p of positions) {
      const g = groups.get(p.eventId) ?? { eventId: p.eventId, title: p.eventTitle, beginAt: p.beginAt, league: p.league, isLive: p.isLive, positions: [] };
      g.positions.push(p);
      groups.set(p.eventId, g);
    }
    const games = [...groups.values()].sort((a, b) => Number(b.isLive) - Number(a.isLive) || a.beginAt - b.beginAt);
    return NextResponse.json({ owner: addr, summary, games });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
