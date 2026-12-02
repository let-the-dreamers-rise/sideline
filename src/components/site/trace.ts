import hero from "@/data/hero.json";

export type Pt = [number, number]; // [seconds from kickoff, price 0..1]
export interface Quake { t: number; clock: string; type: string; text: string; before: number; after: number; home: number; away: number }

export const GAME = hero as unknown as {
  eventId: string; title: string; league: string; date: string; team: string; home: string; away: string; beginAt: number;
  series: Pt[]; kalshi: Pt[]; swings: Quake[];
};

export const T0 = GAME.series[0][0];
export const T1 = GAME.series[GAME.series.length - 1][0];
export const QUAKES = GAME.swings.filter((s) => /goal/i.test(s.type));

export function priceAt(series: Pt[], t: number): number {
  let p = series[0][1];
  for (const [ts, v] of series) { if (ts > t) break; p = v; }
  return p;
}

export const STAKE = 100;
export const KICKOFF_PX = priceAt(GAME.series, 0);
export const CONTRACTS = STAKE / KICKOFF_PX;

/** step path in a W x H box with padding; price range 0..1 */
export function stepPath(series: Pt[], W: number, H: number, pad = 0) {
  const x = (t: number) => ((t - T0) / (T1 - T0)) * W;
  const y = (p: number) => pad + (1 - p) * (H - 2 * pad);
  let d = "";
  series.forEach(([t, p], i) => {
    d += (i ? "L" : "M") + x(t).toFixed(1) + "," + y(p).toFixed(1);
    if (i < series.length - 1) d += "H" + x(series[i + 1][0]).toFixed(1);
  });
  return { d, x, y };
}

/** The raw ticker as a fan sees it: the same line with unexplained tremor on top. Deterministic. */
export function noisePath(series: Pt[], W: number, H: number, pad = 0, amp = 0.06) {
  const x = (t: number) => ((t - T0) / (T1 - T0)) * W;
  const y = (p: number) => pad + (1 - Math.max(0, Math.min(1, p))) * (H - 2 * pad);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const steps = 260;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = T0 + ((T1 - T0) * i) / steps;
    const p = priceAt(series, t) + rnd() * amp * (0.4 + Math.abs(Math.sin(i * 0.7)));
    d += (i ? "L" : "M") + x(t).toFixed(1) + "," + y(p).toFixed(1);
  }
  return d;
}

export const fmtUsd = (n: number, sign = false) => (n < 0 ? "−$" : sign && n > 0 ? "+$" : "$") + Math.abs(n).toFixed(2);
export const fmtC = (p: number) => (p > 0.99 ? `${(Math.floor(p * 1000) / 10).toFixed(1)}¢` : `${Math.round(p * 100)}¢`);
