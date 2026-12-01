import { NextResponse } from "next/server";
import { listSports, toOutcomes } from "@/lib/jup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const LEAGUES = ["nfl", "nba", "epl", "cfb", "nhl", "ucl", "lal"];
    const [live, ...ups] = await Promise.all([listSports("live"), ...LEAGUES.map((l) => listSports("upcoming", l).catch(() => []))]);
    const upcoming = ups.flat();
    const map = (e: Awaited<ReturnType<typeof listSports>>[number]) => {
      const ml = toOutcomes(e).filter((o) => o.type === "moneyline").slice(0, 3);
      return {
        eventId: e.eventId, title: e.metadata.title, league: e.subcategory, beginAt: Number(e.beginAt ?? 0), isLive: e.isLive,
        volumeUsd: Number(e.volumeUsd ?? 0) / 1e6,
        outcomes: ml.map((o) => ({ label: o.label, price: o.buyYes, logo: o.team?.logo, color: o.team?.color })),
      };
    };
    const big = new Set(["nfl", "nba", "epl", "cfb", "cbb", "nhl", "lal", "ucl", "sea", "bun", "fl1", "mlb", "mls"]);
    const sort = (a: { volumeUsd: number }, b: { volumeUsd: number }) => b.volumeUsd - a.volumeUsd;
    return NextResponse.json({
      live: live.map(map).filter((e) => big.has(e.league)).sort(sort).slice(0, 24),
      upcoming: upcoming.map(map).filter((e) => big.has(e.league)).filter((e) => e.beginAt > Date.now() / 1000 - 3600).sort((a, b) => a.beginAt - b.beginAt).slice(0, 36),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
