import { NextResponse } from "next/server";
import { jpost } from "@/lib/jup";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { signedTransaction, context, requestId } = (await req.json()) as { signedTransaction: string; context?: unknown; requestId?: string };
  if (!signedTransaction) return NextResponse.json({ error: "signedTransaction required" }, { status: 400 });
  try {
    return NextResponse.json(await jpost("/execute", { signedTransaction, ...(context ? { context } : {}), ...(requestId ? { requestId } : {}) }));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
