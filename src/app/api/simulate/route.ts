import { NextResponse } from "next/server";
import { Connection, VersionedTransaction } from "@solana/web3.js";

export const dynamic = "force-dynamic";

// Dry-runs the unsigned exit against live Solana mainnet (no signature, nothing sent) and reports
// whether Jupiter's program accepts it right now and what it would cost in compute.
export async function POST(req: Request) {
  const { transaction } = (await req.json()) as { transaction?: string };
  if (!transaction) return NextResponse.json({ error: "transaction required" }, { status: 400 });
  try {
    const tx = VersionedTransaction.deserialize(Buffer.from(transaction, "base64"));
    const conn = new Connection(process.env.RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
    const t0 = Date.now();
    const { context, value } = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
    const failedAt = value.err ? (value.logs ?? []).filter((l) => /failed|error/i.test(l)).slice(-2) : [];
    return NextResponse.json({ ok: !value.err, err: value.err ?? null, units: value.unitsConsumed ?? null, slot: context.slot, ms: Date.now() - t0, failedAt });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
