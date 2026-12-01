// Builds everything Sideline knows about one game: venue prices, live state, plays, second opinions, swings.
import { getEvent, toOutcomes, type RawEvent } from "./jup";
import { findGame, summary } from "./espn";
import { priceHistory } from "./poly";
import { kalshiForGame, kalshiFor, kalshiHistory, SERIES } from "./kalshi";
import { attribute } from "./swings";
import type { GameState, KalshiQuote, Outcome, Play, PricePoint, Swing } from "./types";

export interface OutcomeView extends Outcome {
  series: PricePoint[];
  kalshi?: KalshiQuote;
  kalshiSeries?: PricePoint[];
  swings: Swing[];
}

export interface GameContext {
  eventId: string;
  title: string;
  league: string;
  beginAt: number;
  isLive: boolean;
  isActive: boolean;
  game: GameState | null;
  plays: Play[];
  outcomes: OutcomeView[];
  kalshiEvent?: string;
  updatedAt: number;
}

const LEAGUE_ALIAS: Record<string, string> = { "laliga": "lal", "la-liga": "lal", "premier-league": "epl", ncaaf: "cfb", ncaab: "cbb", "serie-a": "sea", bundesliga: "bun", "ligue-1": "fl1" };

function leagueOf(ev: RawEvent): string {
  const s = (ev.subcategory || "").toLowerCase();
  if (s) return LEAGUE_ALIAS[s] ?? s;
  const slug = ev.metadata?.slug ?? "";
  return slug.split("-")[0];
}

export async function buildGame(eventId: string, focusMarkets: string[] = []): Promise<GameContext> {
  const ev = await getEvent(eventId, focusMarkets.length > 0);
  const league = leagueOf(ev);
  const beginAt = Number(ev.beginAt ?? 0);
  const all = toOutcomes(ev);
  const moneyline = all.filter((o) => o.type === "moneyline" || o.type === "" || !o.type);
  const focus = all.filter((o) => focusMarkets.includes(o.marketId));
  const chosen = [...new Map([...focus, ...moneyline.slice(0, 3)].map((o) => [o.marketId, o])).values()];

  const names = [...new Set(all.flatMap((o) => [o.team?.name, o.label]).filter(Boolean) as string[])];
  const titleNames = (ev.metadata?.title ?? "").split(/\s+vs\.?\s+/i);
  const abbrs = [...new Set(all.map((o) => o.team?.abbr).filter(Boolean) as string[])];

  const game = beginAt ? await findGame(league, beginAt, [...names, ...titleNames], abbrs).catch(() => null) : null;
  const live = !!(ev.isLive || game?.status === "in");
  const detail = game?.espnId ? await summary(league, game.espnId, game.status !== "post").catch(() => null) : null;
  const g = detail?.game ? { ...game!, ...detail.game, name: detail.game.name || game!.name } : game;
  const plays = detail?.plays ?? [];

  const now = Math.floor(Date.now() / 1000);
  const start = g?.status === "pre" || !g ? Math.min((beginAt || now) - 30 * 60, now - 18 * 3600) : (beginAt || now) - 30 * 60;
  const end = g?.status === "post" ? Math.min(now, (plays.at(-1)?.t ?? beginAt + 4 * 3600) + 20 * 60) : now;

  const kal = g ? await kalshiForGame(league, g, live).catch(() => null) : null;

  const outcomes: OutcomeView[] = await Promise.all(
    chosen.map(async (o) => {
      const series = o.clobYes && start < end ? await priceHistory(o.clobYes, start, end).catch(() => []) : [];
      const teamName = o.team?.name || o.label;
      const kalshi = kal && g && o.type === "moneyline" ? kalshiFor(kal.quotes, g, teamName) : undefined;
      const kalshiSeries = kalshi && SERIES[league] ? await kalshiHistory(kalshi.ticker, SERIES[league], start, end).catch(() => []) : [];
      return { ...o, series, kalshi, kalshiSeries, swings: attribute(plays, series) };
    })
  );

  return {
    eventId,
    title: ev.metadata?.title ?? eventId,
    league,
    beginAt,
    isLive: live,
    isActive: ev.isActive,
    game: g ?? null,
    plays,
    outcomes,
    kalshiEvent: kal?.event,
    updatedAt: now,
  };
}
