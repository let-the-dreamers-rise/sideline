import { NextResponse } from "next/server";
import { recentTrades, getPositions } from "@/lib/jup";

export const dynamic = "force-dynamic";

// Finds a real wallet that is holding sports positions right now, so anyone can see Sideline on live money.
export async function GET() {
  try {
    const trades = await recentTrades();
    const owners = [...new Set(trades.filter((t) => t.action === "buy" && / vs\.? /i.test(t.eventTitle)).map((t) => t.ownerPubkey))];
    for (const o of owners.slice(0, 4)) {
      const { positions } = await getPositions(o);
      if (positions.some((p) => p.status === "open" && / vs\.? /i.test(p.eventTitle))) return NextResponse.json({ owner: o });
    }
    return NextResponse.json({ owner: owners[0] ?? null });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
