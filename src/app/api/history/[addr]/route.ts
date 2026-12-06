// A wallet's real trade history on Jupiter Prediction: fills, claims and losses, newest first.
import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { jget } from "@/lib/jup";

export const dynamic = "force-dynamic";

interface Raw {
  id: number; eventType: string; signature: string; timestamp: number; positionPubkey: string; marketId: string; eventId: string;
  isBuy: boolean; isYes: boolean; filledContractsDecimal: string; avgFillPriceUsd: string | null; totalCostUsd: string | null;
  feeUsd: string | null; netProceedsUsd: string | null; realizedPnl: string | null; payoutAmountUsd: string | null;
  marketMetadata?: { title?: string; result?: string | null; team?: { imageUrl?: string } | null };
  eventMetadata?: { title?: string; subcategory?: string; category?: string; imageUrl?: string };
}
export interface HistoryRow {
  id: number; kind: "buy" | "sell" | "claim" | "lost"; sig: string; t: number; positionPubkey: string; eventId: string;
  event: string; market: string; league?: string; category?: string; image?: string; side: "YES" | "NO";
  contracts: number; price: number | null; usd: number; fee: number; pnl: number | null;
}

const m = (v: string | null | undefined) => (v == null ? null : Number(v) / 1e6);
const KIND: Record<string, HistoryRow["kind"] | undefined> = { payout_claimed: "claim", position_lost: "lost" };

export async function GET(req: Request, { params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  try { new PublicKey(addr); } catch { return NextResponse.json({ error: "Not a Solana address" }, { status: 400 }); }
  const u = new URL(req.url);
  const start = Math.max(0, Number(u.searchParams.get("start") ?? 0) || 0);
  const size = Math.min(100, Math.max(10, Number(u.searchParams.get("size") ?? 100) || 100));
  try {
    const r = await jget<{ data: Raw[]; pagination: { total: number; hasNext: boolean } }>(`/history?ownerPubkey=${addr}&start=${start}&end=${start + size}`, 15000);
    const rows: HistoryRow[] = [];
    for (const x of r.data ?? []) {
      const kind = x.eventType === "order_filled" ? (x.isBuy ? "buy" : "sell") : KIND[x.eventType];
      if (!kind) continue; // order_created / order_closed are pending or cancelled orders, not money moving
      const contracts = Number(x.filledContractsDecimal || 0);
      const usd = kind === "buy" ? m(x.totalCostUsd) ?? 0 : kind === "sell" ? m(x.netProceedsUsd) ?? 0 : kind === "claim" ? m(x.payoutAmountUsd) ?? 0 : 0;
      rows.push({
        id: x.id, kind, sig: x.signature, t: x.timestamp, positionPubkey: x.positionPubkey, eventId: x.eventId,
        event: x.eventMetadata?.title ?? "", market: x.marketMetadata?.title ?? "", league: x.eventMetadata?.subcategory, category: x.eventMetadata?.category,
        image: x.marketMetadata?.team?.imageUrl ?? x.eventMetadata?.imageUrl, side: x.isYes ? "YES" : "NO",
        contracts, price: kind === "buy" || kind === "sell" ? m(x.avgFillPriceUsd) : null, usd, fee: m(x.feeUsd) ?? 0, pnl: m(x.realizedPnl),
      });
    }
    return NextResponse.json({ rows, total: r.pagination?.total ?? rows.length, hasNext: !!r.pagination?.hasNext, next: start + size });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
