import hero from './data/hero.json';
export type Pt = [number, number];
type Swing = { t: number; clock: string; type: string; text: string; before: number; after: number; home: number; away: number };
export const GAME = hero as unknown as { title: string; league: string; date: string; home: string; away: string; series: Pt[]; kalshi: Pt[]; swings: Swing[] };
export const T0 = GAME.series[0][0];
export const T1 = GAME.series[GAME.series.length - 1][0];
export const GOALS = GAME.swings.filter((s) => /goal/i.test(s.type));
export const priceAt = (s: Pt[], t: number) => { let p = s[0][1]; for (const [ts, v] of s) { if (ts > t) break; p = v; } return p; };
export const KICK = priceAt(GAME.series, 0);
export const CONTRACTS = 100 / KICK; // "what if you held $100 at kickoff" — same framing as the live site
export const fmtC = (p: number) => (p > 0.99 ? `${(Math.floor(p * 1000) / 10).toFixed(1)}¢` : `${Math.round(p * 100)}¢`);
export const fmtUsd = (n: number, sign = false) => (n < 0 ? '−$' : sign && n > 0 ? '+$' : '$') + Math.abs(n).toFixed(2);
export const valueAt = (t: number) => CONTRACTS * priceAt(GAME.series, t);

/** deterministic tremor: the ticker as a fan sees it */
export function noisePts(series: Pt[], tEnd: number, steps = 320, amp = 0.05): Pt[] {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) { const t = T0 + ((T1 - T0) * i) / steps; const r = rnd(); if (t > tEnd) break; out.push([t, priceAt(series, t) + r * amp * (0.4 + Math.abs(Math.sin(i * 0.7)))]); }
  return out;
}
export function stepD(series: Pt[], tEnd: number, x: (t: number) => number, y: (p: number) => number) {
  let d = '';
  for (let i = 0; i < series.length; i++) {
    const [t, p] = series[i]; if (t > tEnd) break;
    d += (i ? 'L' : 'M') + x(t).toFixed(1) + ',' + y(p).toFixed(1);
    const nt = i < series.length - 1 ? Math.min(series[i + 1][0], tEnd) : tEnd;
    d += 'H' + x(nt).toFixed(1);
  }
  return d;
}
export const lineD = (pts: Pt[], x: (t: number) => number, y: (p: number) => number) => pts.map(([t, p], i) => (i ? 'L' : 'M') + x(t).toFixed(1) + ',' + y(p).toFixed(1)).join('');
