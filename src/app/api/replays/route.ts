import { NextResponse } from "next/server";

export const revalidate = 1800;

const OK = /^(nfl|nba|cfb|cbb|nhl|epl|lal|ucl|sea|bun|fl1|mlb)-[a-z0-9]+-[a-z0-9]+-\d{4}-\d{2}-\d{2}$/;

export async function GET() {
  const since = new Date(Date.now() - 10 * 86400000).toISOString();
  const r = await fetch(
    `https://gamma-api.polymarket.com/events?tag_slug=games&closed=true&order=volume&ascending=false&end_date_min=${since}&limit=60&include_markets=false`,
    { next: { revalidate: 1800 } }
  );
  if (!r.ok) return NextResponse.json({ games: [] });
  const ev = (await r.json()) as { id: string; slug: string; title: string; volume?: number | string; endDate?: string; image?: string }[];
  const games = ev
    .filter((e) => OK.test(e.slug))
    .slice(0, 12)
    .map((e) => ({ eventId: `POLY-${e.id}`, title: e.title, league: e.slug.split("-")[0], volume: Number(e.volume ?? 0), date: e.slug.slice(-10) }));
  return NextResponse.json({ games });
}
