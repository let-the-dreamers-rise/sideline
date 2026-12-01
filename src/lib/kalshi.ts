// Kalshi public market data, used as an independent second price for the same game.
import type { GameState, KalshiQuote } from "./types";
import { teamMatches } from "./espn";

const BASE = "https://api.elections.kalshi.com/trade-api/v2";
export const SERIES: Record<string, string> = {
  nfl: "KXNFLGAME", nba: "KXNBAGAME", nhl: "KXNHLGAME", mlb: "KXMLBGAME", cfb: "KXNCAAFGAME", cbb: "KXNCAAMBGAME",
  epl: "KXEPLGAME", lal: "KXLALIGAGAME", ucl: "KXUCLGAME", sea: "KXSERIEAGAME", bun: "KXBUNDESLIGAGAME", fl1: "KXLIGUE1GAME", mls: "KXMLSGAME",
};
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/* eslint-disable @typescript-eslint/no-explicit-any */
async function kget(path: string, revalidate: number): Promise<any> {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(BASE + path, { next: { revalidate } });
    if (r.status === 429) { await new Promise((res) => setTimeout(res, 700 * (i + 1))); continue; }
    if (!r.ok) throw new Error(`kalshi ${r.status}`);
    return r.json();
  }
  throw new Error("kalshi rate limited");
}

function etDateCode(unix: number) {
  // Kalshi game tickers use the US Eastern calendar date.
  const d = new Date(unix * 1000);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "2-digit", month: "numeric", day: "2-digit" }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = Number(parts.find((p) => p.type === "month")!.value);
  const day = parts.find((p) => p.type === "day")!.value;
  return `${y}${MON[m - 1]}${day}`;
}

const num = (s: any) => (s == null || s === "" ? null : Number(s));

export async function kalshiForGame(league: string, g: GameState, live: boolean): Promise<{ event: string; quotes: KalshiQuote[] } | null> {
  const series = SERIES[league];
  if (!series) return null;
  const code = etDateCode(g.startsAt);
  const ttl = live ? 5 : 60;
  let eventTicker: string | null = null;
  // fast path: ticker is SERIES-DATE{AWAY}{HOME} for US leagues
  const guess = `${series}-${code}${g.away.abbr}${g.home.abbr}`.toUpperCase();
  try {
    const j = await kget(`/markets?event_ticker=${guess}`, ttl);
    if (j.markets?.length) eventTicker = guess;
  } catch { /* fall through */ }
  if (!eventTicker) {
    const j = await kget(`/events?series_ticker=${series}&limit=200`, 300).catch(() => null);
    const cands = (j?.events ?? []).filter((e: any) => String(e.event_ticker).includes(code));
    let best: { t: string; s: number } | null = null;
    for (const e of cands) {
      const title: string = e.title ?? "";
      const [a, b] = title.split(/\s+vs\.?\s+|\s+at\s+/i);
      if (!a || !b) continue;
      const s = Math.max(teamMatches(g.home, [a]), teamMatches(g.home, [b])) + Math.max(teamMatches(g.away, [a]), teamMatches(g.away, [b]));
      if (s >= 2 && (!best || s > best.s)) best = { t: e.event_ticker, s };
    }
    eventTicker = best?.t ?? null;
  }
  if (!eventTicker) return null;
  const j = await kget(`/markets?event_ticker=${eventTicker}`, ttl);
  const quotes: KalshiQuote[] = (j.markets ?? []).map((m: any) => ({
    ticker: m.ticker,
    label: m.yes_sub_title || m.title,
    yesBid: num(m.yes_bid_dollars),
    yesAsk: num(m.yes_ask_dollars),
    last: num(m.last_price_dollars),
    url: `https://kalshi.com/markets/${String(series).toLowerCase()}/${eventTicker.toLowerCase()}`,
  }));
  return { event: eventTicker, quotes };
}

export function kalshiFor(quotes: KalshiQuote[], g: GameState, teamName: string): KalshiQuote | undefined {
  // match the Kalshi market whose label refers to the same team as `teamName`
  if (/^(draw|tie)\b/i.test(teamName.trim()) || /\bdraw\b/i.test(teamName)) return quotes.find((q) => /^(tie|draw)$/i.test(q.label.trim()) || /-TIE$/i.test(q.ticker));
  const hs = teamMatches(g.home, [teamName]), as = teamMatches(g.away, [teamName]);
  if (hs === 0 && as === 0) return undefined;
  const side = hs >= as ? g.home : g.away;
  let best: { q: KalshiQuote; s: number } | undefined;
  for (const q of quotes) {
    const s = teamMatches(side, [q.label]) + (q.ticker.endsWith("-" + side.abbr?.toUpperCase()) ? 3 : 0);
    if (/^(tie|draw)$/i.test(q.label.trim())) continue;
    if (s > 0 && (!best || s > best.s)) best = { q, s };
  }
  return best?.q;
}

export async function kalshiHistory(ticker: string, series: string, start: number, end: number) {
  const j = await kget(`/series/${series}/markets/${ticker}/candlesticks?start_ts=${start}&end_ts=${end}&period_interval=1`, 3600).catch(() => null);
  return (j?.candlesticks ?? []).map((c: any) => ({ t: c.end_period_ts, p: num(c.price?.close_dollars) ?? num(c.yes_bid?.close_dollars) })).filter((x: any) => x.p != null);
}
