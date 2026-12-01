import { NextResponse } from "next/server";
import { jpost } from "@/lib/jup";

export const dynamic = "force-dynamic";

// Builds the real, unsigned Solana transaction that sells a whole position on Jupiter.
// Nothing moves until the owner signs it in their own wallet.
export async function POST(req: Request) {
  const { owner, positionPubkey } = (await req.json()) as { owner: string; positionPubkey: string };
  if (!owner || !positionPubkey) return NextResponse.json({ error: "owner and positionPubkey required" }, { status: 400 });
  try {
    const r = await jpost<Record<string, unknown>>(`/positions/${positionPubkey}`, { ownerPubkey: owner }, "DELETE");
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
