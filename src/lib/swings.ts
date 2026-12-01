// Attribute market price moves to the plays that caused them.
import type { Play, PricePoint, Swing } from "./types";
import { priceAt } from "./poly";

const BIG = /(touchdown|interception|fumble|safety|field goal|sack|goal|red card|penalty kick|penalty - scored|own goal|three point|3-pt|dunk|injur|turnover|punt return|kickoff return|blocked|missed|steal|power play|ejection)/i;

function importance(p: Play): number {
  let s = 0;
  if (p.scoring) s += 2;
  if (BIG.test(p.type) || BIG.test(p.text)) s += 1;
  return s;
}

export function attribute(plays: Play[], series: PricePoint[], opts: { windowAfter?: number; top?: number } = {}): Swing[] {
  const after = opts.windowAfter ?? 90;
  if (!series.length || !plays.length) return [];
  const raw: (Swing & { rank: number })[] = [];
  for (let i = 0; i < plays.length; i++) {
    const p = plays[i];
    const prevT = p.t - 30;
    const b = priceAt(series, prevT);
    const a = priceAt(series, p.t + after);
    if (b == null || a == null) continue;
    const wpPrev = i > 0 ? plays[i - 1].homeWinProb : undefined;
    const wpMove = p.homeWinProb != null && wpPrev != null ? Math.abs(p.homeWinProb - wpPrev) : 0;
    const delta = a - b;
    raw.push({ play: p, before: b, after: a, delta, rank: (Math.abs(delta) + 0.6 * wpMove) * (1 + 0.5 * importance(p)) });
  }
  // greedy: strongest first, one play per ~2 minute cluster
  raw.sort((x, y) => y.rank - x.rank);
  const picked: Swing[] = [];
  for (const s of raw) {
    if (Math.abs(s.delta) < 0.02) continue;
    if (picked.some((q) => Math.abs(q.play.t - s.play.t) < 100)) continue;
    picked.push({ play: s.play, before: s.before, after: s.after, delta: s.delta });
    if (picked.length >= (opts.top ?? 12)) break;
  }
  return picked.sort((x, y) => x.play.t - y.play.t);
}

// Moment where a holder would have locked the most value (max price) before the result.
export function bestExit(series: PricePoint[], from: number, to: number) {
  let best: PricePoint | null = null;
  for (const p of series) if (p.t >= from && p.t <= to && (!best || p.p > best.p)) best = p;
  return best;
}
