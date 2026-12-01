// ESPN public site API: scoreboards, play-by-play with wallclock timestamps, model win probability.
import type { GameState, Play, Team } from "./types";

export const SPORT_PATH: Record<string, string> = {
  nfl: "football/nfl",
  cfb: "football/college-football",
  nba: "basketball/nba",
  cbb: "basketball/mens-college-basketball",
  wnba: "basketball/wnba",
  nhl: "hockey/nhl",
  mlb: "baseball/mlb",
  epl: "soccer/eng.1",
  lal: "soccer/esp.1",
  sea: "soccer/ita.1",
  bun: "soccer/ger.1",
  fl1: "soccer/fra.1",
  ucl: "soccer/uefa.champions",
  uel: "soccer/uefa.europa",
  mls: "soccer/usa.1",
  efl: "soccer/eng.2",
};

const BASE = "https://site.api.espn.com/apis/site/v2/sports";

async function get<T>(url: string, revalidate = 10): Promise<T> {
  const r = await fetch(url, { next: { revalidate } });
  if (!r.ok) throw new Error(`espn ${r.status} ${url}`);
  return r.json();
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function team(c: any): Team {
  return {
    name: c.team?.shortDisplayName || c.team?.name || c.team?.displayName,
    abbr: c.team?.abbreviation,
    logo: c.team?.logo || c.team?.logos?.[0]?.href,
    color: c.team?.color ? `#${c.team.color}` : undefined,
    score: c.score,
  };
}

function toGame(e: any, league: string): GameState {
  const comp = e.competitions?.[0] ?? {};
  const cs = comp.competitors ?? [];
  const home = cs.find((c: any) => c.homeAway === "home") ?? cs[0];
  const away = cs.find((c: any) => c.homeAway === "away") ?? cs[1];
  const st = e.status?.type ?? comp.status?.type ?? {};
  const sit = comp.situation;
  let possession: string | undefined;
  if (sit?.possession) {
    const owner = cs.find((c: any) => c.team?.id === sit.possession || c.id === sit.possession);
    possession = owner?.team?.abbreviation;
  }
  return {
    espnId: e.id,
    league: league as GameState["league"],
    sportPath: SPORT_PATH[league],
    name: e.shortName || e.name,
    startsAt: Math.floor(new Date(e.date).getTime() / 1000),
    status: st.state === "in" ? "in" : st.state === "post" ? "post" : "pre",
    detail: st.shortDetail || st.detail || "",
    home: team(home),
    away: team(away),
    possession,
    homeWinProb: sit?.lastPlay?.probability?.homeWinPercentage,
  };
}

function ymd(d: Date) {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export async function scoreboard(league: string, date?: Date): Promise<GameState[]> {
  const path = SPORT_PATH[league];
  if (!path) return [];
  const q = date ? `?dates=${ymd(date)}` : "";
  const extra = league === "cbb" || league === "cfb" ? (q ? "&" : "?") + "groups=50&limit=300" : "";
  const d = await get<any>(`${BASE}/${path}/scoreboard${q}${extra}`, 15);
  return (d.events ?? []).map((e: any) => toGame(e, league));
}

const ts = (s?: string) => (s ? Math.floor(new Date(s).getTime() / 1000) : 0);

export interface GameDetail { game: GameState; plays: Play[] }

export async function summary(league: string, espnId: string, live = true): Promise<GameDetail> {
  const path = SPORT_PATH[league];
  const d = await get<any>(`${BASE}/${path}/summary?event=${espnId}`, live ? 8 : 3600);
  const header = d.header ?? {};
  const comp = header.competitions?.[0] ?? {};
  const fakeEvent = { id: espnId, name: header.competitions?.[0]?.competitors?.map((c: any) => c.team?.displayName).join(" vs "), date: comp.date, competitions: [comp], status: comp.status };
  const game = toGame(fakeEvent, league);
  const cs = comp.competitors ?? [];
  const away = cs.find((c: any) => c.homeAway === "away");
  const home = cs.find((c: any) => c.homeAway === "home");
  game.name = `${away?.team?.shortDisplayName ?? away?.team?.displayName} at ${home?.team?.shortDisplayName ?? home?.team?.displayName}`;
  const idToAbbr = new Map<string, string>();
  for (const c of cs) idToAbbr.set(String(c.team?.id ?? c.id), c.team?.abbreviation);

  const wp = new Map<string, number>();
  for (const w of d.winprobability ?? []) wp.set(String(w.playId), w.homeWinPercentage);

  const raw: any[] = [];
  if (d.drives) {
    for (const dr of [...(d.drives.previous ?? []), ...(d.drives.current ? [d.drives.current] : [])]) {
      for (const p of dr.plays ?? []) raw.push({ ...p, _team: dr.team?.abbreviation });
    }
  } else if (Array.isArray(d.plays)) {
    raw.push(...d.plays);
  } else if (Array.isArray(d.keyEvents)) {
    raw.push(...d.keyEvents);
  }

  const seen = new Set<string>();
  const plays: Play[] = [];
  let lastAway = 0, lastHome = 0;
  for (const p of raw) {
    const id = String(p.id);
    if (seen.has(id) || !p.wallclock) continue;
    seen.add(id);
    const type = p.type?.text ?? "";
    let text: string = p.text ?? p.shortText ?? type;
    if (!text) continue;
    if (/^(Timeout|Official Timeout|End Period|End of Game|End of Half|Two-minute warning|Start Period|End Of Period|Start Delay|End Delay|Halftime|Kickoff|Start 2nd Half|End Regular Time)$/i.test(type) || /Official Timeout/i.test(text)) continue;
    text = text.replace(/\s+/g, " ").trim();
    if (typeof p.awayScore === "number") { lastAway = p.awayScore; lastHome = p.homeScore; }
    else if (p.scoringPlay && typeof p.text === "string") {
      // soccer: "Goal! Everton 0, Liverpool 1."
      const m = /(\d+),[^\d]+(\d+)\./.exec(p.text);
      if (m) { lastHome = Number(m[1]); lastAway = Number(m[2]); }
    }
    plays.push({
      id,
      t: ts(p.wallclock),
      period: p.period?.number ?? 0,
      clock: p.clock?.displayValue ?? "",
      type,
      text,
      team: p.team?.id ? idToAbbr.get(String(p.team.id)) : p._team,
      awayScore: lastAway,
      homeScore: lastHome,
      scoring: !!p.scoringPlay,
      homeWinProb: wp.get(id),
    });
  }
  plays.sort((a, b) => a.t - b.t);
  return { game, plays };
}

/* ---------- matching Jupiter events to ESPN games ---------- */
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/\b(fc|cf|afc|sc|ac|the|club|de|hotspur|united|city)\b/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

function nameScore(a: string, b: string): number {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 3;
  if (x.includes(y) || y.includes(x)) return 2;
  const xs = new Set(x.split(" ")), ys = y.split(" ");
  return ys.some((w) => w.length > 2 && xs.has(w)) ? 1 : 0;
}

export function teamMatches(t: Team, names: string[], abbrs: string[] = []): number {
  let best = 0;
  for (const n of names) {
    best = Math.max(best, nameScore(n, t.name), nameScore(n, t.abbr) >= 3 ? 3 : 0);
  }
  if (abbrs.some((a) => a && t.abbr && a.toLowerCase() === t.abbr.toLowerCase())) best = Math.max(best, 2);
  return best;
}

export async function findGame(league: string, beginAt: number, names: string[], abbrs: string[]): Promise<GameState | null> {
  if (!SPORT_PATH[league]) return null;
  const dates = new Set<number>();
  for (const off of [-1, 0, 1]) dates.add(Math.floor((beginAt * 1000 + off * 86400000) / 86400000));
  const boards = await Promise.all([...dates].map((d) => scoreboard(league, new Date(d * 86400000)).catch(() => [])));
  let best: { g: GameState; s: number } | null = null;
  for (const g of boards.flat()) {
    if (Math.abs(g.startsAt - beginAt) > 8 * 3600) continue;
    const s = teamMatches(g.home, names, abbrs) + teamMatches(g.away, names, abbrs);
    if (s >= 3 && (!best || s > best.s)) best = { g, s };
  }
  return best?.g ?? null;
}
