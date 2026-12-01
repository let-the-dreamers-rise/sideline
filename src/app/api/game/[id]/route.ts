import { NextResponse } from "next/server";
import { buildGame } from "@/lib/game";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const markets = (new URL(req.url).searchParams.get("markets") || "").split(",").filter(Boolean);
  try {
    return NextResponse.json(await buildGame(id, markets));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
