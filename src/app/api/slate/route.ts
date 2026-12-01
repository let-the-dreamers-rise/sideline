import { NextResponse } from "next/server";
import { jget, toOutcomes, type RawEvent } from "@/lib/jup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const LEAGUES = ["nfl", "nba", "epl", "cfb", "nhl", "ucl", "lal"];

async function league(sub: string): Promise<RawEvent[]> {
  const q = new URLSearchParams({ category: "sports", subcategory: sub, includeMarkets: "true", start: "0", end: "100" });
  const r = await jget<{ data: RawEvent[] }>(`/events?${q}`, 45000);
  return r.data ?? [];
}

export async function GET() {
  try {
    const all = (await Promise.all(LEAGUES.map((l) => league(l).catch(() => [])))).flat();
    const now = Date.now() / 1000;
    const games = all
      .filter((e) => / vs\.? /i.test(e.metadata?.title ?? "") && e.beginAt)
      .map((e) => {
        const ml = toOutcomes(e).filter((o) => o.type === "moneyline").slice(0, 3);
        return {
          eventId: e.eventId, title: e.metadata.title, league: e.subcategory, beginAt: Number(e.beginAt ?? 0), isLive: e.isLive,
          volumeUsd: Number(e.volumeUsd ?? 0) / 1e6,
          outcomes: ml.map((o) => ({ label: o.label, price: o.buyYes, logo: o.team?.logo, color: o.team?.color })),
        };
      });
    const live = games.filter((g) => g.isLive || (g.beginAt < now && g.beginAt > now - 4 * 3600)).sort((a, b) => b.volumeUsd - a.volumeUsd);
    const upcoming = games.filter((g) => !g.isLive && g.beginAt >= now).sort((a, b) => a.beginAt - b.beginAt).slice(0, 40);
    return NextResponse.json({ live, upcoming }, { headers: { "cache-control": "s-maxage=30, stale-while-revalidate=120" } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message, live: [], upcoming: [] }, { status: 502 });
  }
}
