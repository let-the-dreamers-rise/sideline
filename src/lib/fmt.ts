export const usd = (n: number, sign = false) => {
  const s = Math.abs(n) >= 1000 ? Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 }) : Math.abs(n).toFixed(2);
  return (n < 0 ? "−$" : sign && n > 0 ? "+$" : "$") + s;
};
export const cents = (p?: number | null) => (p == null ? "—" : `${(p * 100).toFixed(p < 0.1 || p > 0.9 ? 1 : 0)}¢`);
export const pct = (p?: number | null) => (p == null ? "—" : `${Math.round(p * 100)}%`);
export const short = (a: string) => a.slice(0, 4) + "…" + a.slice(-4);
export const LEAGUE_NAME: Record<string, string> = {
  nfl: "NFL", nba: "NBA", cfb: "College Football", cbb: "College Hoops", nhl: "NHL", mlb: "MLB", epl: "Premier League",
  lal: "LaLiga", ucl: "Champions League", sea: "Serie A", bun: "Bundesliga", fl1: "Ligue 1", mls: "MLS",
};
export function kickoff(unix: number) {
  const d = new Date(unix * 1000);
  return d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
}
