// Backtest exit rules on real finished games: $100 on each side at kickoff, held to the result vs exited by the rule.
import { NextResponse } from "next/server";
import { buildGame, type GameContext } from "@/lib/game";
import { priceAt } from "@/lib/poly";
import { attribute } from "@/lib/swings";
import { RULE_PRESETS, decodeRule, describe, encodeRule, firstFire, settle, type ExitRule } from "@/lib/rules";

export const maxDuration = 60;
export const revalidate = 1800;

const OK = /^(nfl|nba|cfb|cbb|nhl|epl|lal|ucl|sea|bun|fl1|mlb)-[a-z0-9]+-[a-z0-9]+-\d{4}-\d{2}-\d{2}$/;
const STAKE = 100;

async function recentGames(): Promise<{ eventId: string; title: string }[]> {
  const since = new Date(Date.now() - 10 * 86400000).toISOString();
  const r = await fetch(`https://gamma-api.polymarket.com/events?tag_slug=games&closed=true&order=volume&ascending=false&end_date_min=${since}&limit=80&include_markets=false`, { next: { revalidate: 1800 } });
  if (!r.ok) return [];
  const ev = (await r.json()) as { id: string; slug: string; title: string }[];
  return ev.filter((e) => OK.test(e.slug)).slice(0, 16).map((e) => ({ eventId: `POLY-${e.id}`, title: e.title }));
}

interface Leg { game: string; eventId: string; side: string; kickoff: number; held: number; exited: number; fired?: { clock: string; reason: string; price: number } }

function run(rule: ExitRule, games: GameContext[]) {
  const legs: Leg[] = [];
  for (const g of games) {
    if (g.game?.status !== "post") continue;
    for (const o of g.outcomes) {
      if (o.series.length < 10) continue;
      const start = g.beginAt || o.series[0].t;
      const kick = priceAt(o.series, start) ?? o.series[0].p;
      if (kick < 0.05 || kick > 0.95) continue;
      const contracts = STAKE / kick;
      const end = o.series.at(-1)!.t;
      const held = contracts * settle(o.series);
      const sw = rule.kind === "drop" ? attribute(g.plays, o.series, { top: 99 }) : undefined;
      const f = firstFire(rule, o.series, g.plays, "YES", start, end, sw);
      const exited = f ? contracts * f.price : held;
      legs.push({
        game: g.title, eventId: g.eventId, side: o.label, kickoff: kick, held: round(held), exited: round(exited),
        fired: f ? { clock: f.play ? `${f.play.period}/${f.play.clock}` : "", reason: f.reason, price: f.price } : undefined,
      });
    }
  }
  const fired = legs.filter((l) => l.fired);
  const saved = fired.map((l) => l.exited - l.held);
  return {
    rule: encodeRule(rule), label: describe(rule),
    legs: legs.length, fired: fired.length,
    helped: saved.filter((s) => s > 0.5).length, hurt: saved.filter((s) => s < -0.5).length,
    netUsd: round(saved.reduce((a, b) => a + b, 0)),
    heldUsd: round(legs.reduce((a, l) => a + l.held, 0)), exitedUsd: round(legs.reduce((a, l) => a + l.exited, 0)),
    staked: legs.length * STAKE,
    examples: fired.sort((a, b) => Math.abs(b.exited - b.held) - Math.abs(a.exited - a.held)).slice(0, 4),
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

export async function GET(req: Request) {
  const want = decodeRule(new URL(req.url).searchParams.get("rule"));
  const list = await recentGames();
  const games = (await Promise.all(list.map((g) => buildGame(g.eventId).catch(() => null)))).filter(Boolean) as GameContext[];
  const rules: ExitRule[] = RULE_PRESETS.flatMap((p) => p.values.map((value) => ({ kind: p.kind, value })));
  if (want && !rules.some((r) => encodeRule(r) === encodeRule(want))) rules.push(want);
  const results = rules.map((r) => run(r, games));
  return NextResponse.json({
    games: games.filter((g) => g.game?.status === "post").map((g) => ({ eventId: g.eventId, title: g.title, league: g.league })),
    method: `$${STAKE} on each side of each finished game at the kickoff price, held to the result vs sold when the rule fires (${30}s reaction, 1¢ slippage). Prices: Polymarket CLOB minute history, the same books Jupiter routes to. Plays: ESPN.`,
    results,
    selected: want ? results.find((r) => r.rule === encodeRule(want)) : undefined,
  }, { headers: { "cache-control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
}
