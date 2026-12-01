// Jupiter Prediction API (Polymarket liquidity, settled on Solana).
// Keyless limit is 0.5 rps, so every read goes through a small serial queue and a TTL cache.
import type { Outcome, Position } from "./types";

const BASE = "https://api.jup.ag/prediction/v1";
const KEY = process.env.JUP_API_KEY;
const GAP_MS = KEY ? 120 : 2100;

const cache = new Map<string, { at: number; v: unknown; p?: Promise<unknown> }>();
let chain: Promise<void> = Promise.resolve();
let last = 0;

function slot(): Promise<void> {
  const next = chain.then(async () => {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
  });
  chain = next.catch(() => undefined);
  return next;
}

export async function jget<T>(path: string, ttlMs = 5000): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return (hit.p ?? hit.v) as T;
  const p = (async () => {
    await slot();
    const r = await fetch(BASE + path, {
      headers: KEY ? { "x-api-key": KEY } : {},
      cache: "no-store",
    });
    if (r.status === 429) {
      await new Promise((res) => setTimeout(res, 2500));
      last = Date.now();
      const r2 = await fetch(BASE + path, { headers: KEY ? { "x-api-key": KEY } : {}, cache: "no-store" });
      if (!r2.ok) throw new Error(`jup ${path} ${r2.status}`);
      return r2.json();
    }
    if (!r.ok) throw new Error(`jup ${path} ${r.status}`);
    return r.json();
  })();
  cache.set(path, { at: Date.now(), v: hit?.v, p });
  try {
    const v = await p;
    cache.set(path, { at: Date.now(), v });
    return v as T;
  } catch (e) {
    if (hit?.v !== undefined) { cache.set(path, { at: Date.now(), v: hit.v }); return hit.v as T; }
    cache.delete(path);
    throw e;
  }
}

export async function jpost<T>(path: string, body: unknown, method = "POST"): Promise<T> {
  await slot();
  const r = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(KEY ? { "x-api-key": KEY } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const text = await r.text();
  let j: unknown;
  try { j = JSON.parse(text); } catch { j = { error: text }; }
  if (!r.ok) {
    const msg = (j as { error?: string; message?: string })?.message || (j as { error?: string })?.error || text;
    throw new Error(`Jupiter ${r.status}: ${msg}`);
  }
  return j as T;
}

const usd = (micro: string | number | null | undefined) => (micro == null ? 0 : Number(micro) / 1e6);

// ---------- raw shapes (only the fields we use) ----------
interface RawMarket {
  marketId: string; title: string; status: string; result: string | null;
  isTeamMarket?: boolean; outcomes?: string[]; clobTokenIds?: string[];
  sportsMarketType?: string | null; sportsLine?: number | null;
  team?: { name: string; imageUrl?: string; color?: string; abbreviation?: string } | null;
  pricing?: { buyYesPriceUsd: number; sellYesPriceUsd: number; buyNoPriceUsd: number; sellNoPriceUsd: number; volume?: number };
}
export interface RawEvent {
  eventId: string; isActive: boolean; isLive: boolean; category: string; subcategory: string;
  metadata: { slug: string; title: string; isLive?: boolean; league?: string; imageUrl?: string; closeTime?: string };
  beginAt: string | null; volumeUsd?: string; markets?: RawMarket[];
}

export function toOutcomes(ev: RawEvent): Outcome[] {
  return (ev.markets ?? []).map((m) => {
    const idx = /-(\d+)$/.exec(m.marketId)?.[1];
    const tokens = m.clobTokenIds ?? [];
    let clobYes: string | undefined, clobNo: string | undefined;
    if (m.isTeamMarket && idx !== undefined && tokens.length === 2) {
      clobYes = tokens[Number(idx)];
      clobNo = tokens[1 - Number(idx)];
    } else {
      clobYes = tokens[0]; clobNo = tokens[1];
    }
    const pr = m.pricing;
    return {
      marketId: m.marketId,
      label: m.title,
      team: m.team ? { name: m.team.name, abbr: (m.team.abbreviation || "").toUpperCase(), logo: m.team.imageUrl, color: m.team.color } : undefined,
      type: m.sportsMarketType || "moneyline",
      line: m.sportsLine ?? null,
      clobYes, clobNo,
      buyYes: pr ? usd(pr.buyYesPriceUsd) : undefined,
      sellYes: pr ? usd(pr.sellYesPriceUsd) : undefined,
      buyNo: pr ? usd(pr.buyNoPriceUsd) : undefined,
      sellNo: pr ? usd(pr.sellNoPriceUsd) : undefined,
    };
  });
}

export async function getEvent(eventId: string, all = false): Promise<RawEvent> {
  return jget<RawEvent>(`/events/${encodeURIComponent(eventId)}${all ? "?includeAllMarkets=true" : ""}`, 8000);
}

export async function listSports(filter: "live" | "upcoming" | "trending", sub?: string): Promise<RawEvent[]> {
  const q = new URLSearchParams({ category: "sports", filter, includeMarkets: "true", start: "0", end: sub ? "60" : "200" });
  if (sub) q.set("subcategory", sub);
  const r = await jget<{ data: RawEvent[] }>(`/events?${q}`, filter === "live" ? 15000 : 180000);
  return r.data ?? [];
}

interface RawPosition {
  pubkey: string; ownerPubkey: string; marketId: string; eventId: string; isYes: boolean;
  contractsDecimal: string; totalCostUsd: string; valueUsd: string; avgPriceUsd: string; markPriceUsd: string;
  sellPriceUsd?: string; pnlUsd: string; feesPaidUsd: string; payoutUsd: string; claimable: boolean;
  eventMetadata: { title: string; beginAt: string; subcategory: string; category: string; isLive: boolean };
  marketMetadata: { title: string; status: string; result: string | null; sportsMarketType?: string; sportsLine?: number | null;
    team?: { name: string; imageUrl?: string; color?: string; abbreviation?: string } | null };
}

export async function getPositions(owner: string): Promise<{ positions: Position[]; summary: unknown }> {
  const r = await jget<{ data: RawPosition[]; summary: unknown }>(`/positions?ownerPubkey=${owner}`, 4000);
  const positions = (r.data ?? []).map((p): Position => ({
    pubkey: p.pubkey,
    owner: p.ownerPubkey,
    marketId: p.marketId,
    eventId: p.eventId,
    eventTitle: p.eventMetadata?.title ?? "",
    label: p.marketMetadata?.title ?? "",
    side: p.isYes ? "YES" : "NO",
    contracts: Number(p.contractsDecimal),
    avgPrice: usd(p.avgPriceUsd),
    markPrice: usd(p.markPriceUsd),
    sellPrice: usd(p.sellPriceUsd ?? p.markPriceUsd),
    costUsd: usd(p.totalCostUsd),
    valueUsd: usd(p.valueUsd),
    pnlUsd: usd(p.pnlUsd),
    feesUsd: usd(p.feesPaidUsd),
    payoutUsd: usd(p.payoutUsd),
    beginAt: Number(p.eventMetadata?.beginAt ?? 0),
    league: p.eventMetadata?.subcategory,
    isLive: !!p.eventMetadata?.isLive,
    status: p.marketMetadata?.status ?? "open",
    result: p.marketMetadata?.result ?? null,
    claimable: p.claimable,
    teamColor: p.marketMetadata?.team?.color,
    teamLogo: p.marketMetadata?.team?.imageUrl,
    marketType: p.marketMetadata?.sportsMarketType,
    line: p.marketMetadata?.sportsLine ?? null,
  }));
  return { positions, summary: r.summary };
}

export interface JupTrade {
  id: string; ownerPubkey: string; marketId: string; eventId: string; eventTitle: string; marketTitle: string;
  action: "buy" | "sell"; side: "yes" | "no"; amountUsd: string; priceUsd: string; timestamp: number;
}
export async function recentTrades(): Promise<JupTrade[]> {
  const r = await jget<{ data: JupTrade[] }>(`/trades`, 15000);
  return r.data ?? [];
}

// ---------- exits ----------
// Sell an open position. Returns an unsigned base64 transaction the user signs in their wallet.
export async function buildSell(owner: string, positionPubkey: string, isYes: boolean, contractsMicro: string) {
  return jpost<{ transaction?: string; order?: unknown; execution?: unknown; quote?: unknown } & Record<string, unknown>>(
    "/orders",
    { ownerPubkey: owner, positionPubkey, isYes, isBuy: false, contractsMicro }
  );
}

export async function executeSigned(signedTransaction: string, execution: unknown) {
  return jpost<Record<string, unknown>>("/execute", { signedTransaction, ...(execution ? { execution } : {}) });
}
