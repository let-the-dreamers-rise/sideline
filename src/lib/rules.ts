// Exit rules: conditions on a held side that, once met during a game, prepare the exit.
// One pure engine is used three ways: live (fires an alert and builds the Jupiter exit),
// in replay (shows where it would have fired), and in the backtest over finished games.
import type { Play, PricePoint, Swing } from "./types";
import { priceAt } from "./poly";
import { attribute } from "./swings";

export type RuleKind = "floor" | "drop" | "lock";
export interface ExitRule { kind: RuleKind; value: number }   // floor/lock: price 0..1; drop: price move 0..1 in one play

export interface Fire {
  t: number;          // when the rule would have seen it (unix s)
  price: number;      // your-side price used for the exit (after slippage)
  trigger: number;    // your-side price that met the condition
  play?: Play;        // the play behind it, when there is one
  reason: string;
}

export const SLIPPAGE = 0.01;   // assume we sell 1¢ under the last trade
export const REACTION = 30;     // seconds between seeing the trigger and the exit landing

export const RULE_PRESETS: { kind: RuleKind; label: string; values: number[] }[] = [
  { kind: "floor", label: "Stop-loss: exit if my side falls below", values: [0.15, 0.25, 0.35] },
  { kind: "drop", label: "Bail-out: exit if one play costs me", values: [0.08, 0.12, 0.2] },
  { kind: "lock", label: "Take-profit: exit if my side reaches", values: [0.8, 0.85, 0.9] },
];

export function describe(r: ExitRule): string {
  const c = Math.round(r.value * 100);
  if (r.kind === "floor") return `Exit if it falls below ${c}¢`;
  if (r.kind === "lock") return `Exit if it reaches ${c}¢`;
  return `Exit if one play costs ${c}¢ or more`;
}

export function encodeRule(r: ExitRule) { return `${r.kind}:${Math.round(r.value * 100)}`; }
export function decodeRule(s?: string | null): ExitRule | null {
  const m = /^(floor|drop|lock):(\d{1,2})$/.exec(s ?? "");
  return m ? { kind: m[1] as RuleKind, value: Number(m[2]) / 100 } : null;
}

// Rounded so a NO holder's 93c target fires when YES trades at 7c (1 - 0.07 is 0.92999... in floating point).
const side = (p: number, s: "YES" | "NO") => Math.round((s === "YES" ? p : 1 - p) * 1e9) / 1e9;

/** First moment in [from, to] where the rule is met for a holder of `holdSide` on this outcome's YES series. */
export function firstFire(rule: ExitRule, series: PricePoint[], plays: Play[], holdSide: "YES" | "NO", from: number, to: number, swings?: Swing[]): Fire | null {
  if (!series.length) return null;
  const exitAt = (t: number) => Math.max(0, side(priceAt(series, t + REACTION) ?? series.at(-1)!.p, holdSide) - SLIPPAGE);

  if (rule.kind === "drop") {
    const sw = swings ?? attribute(plays, series, { top: 99 });
    for (const s of sw) {
      if (s.play.t < from || s.play.t > to) continue;
      const move = holdSide === "YES" ? s.delta : -s.delta;
      if (move <= -rule.value) {
        const seen = s.play.t + 90;
        if (seen > to) return null;
        return { t: seen, price: exitAt(seen), trigger: side(s.after, holdSide), play: s.play, reason: `${s.play.type || "A play"} cost ${Math.round(-move * 100)}¢` };
      }
    }
    return null;
  }

  let armed = rule.kind === "lock"; // a stop-loss only arms once the price has been above the floor
  for (const pt of series) {
    if (pt.t < from || pt.t > to) continue;
    const v = side(pt.p, holdSide);
    if (rule.kind === "floor") {
      if (!armed) { if (v > rule.value) armed = true; continue; }
      if (v < rule.value) return { t: pt.t, price: exitAt(pt.t), trigger: v, play: lastPlay(plays, pt.t), reason: `fell to ${Math.round(v * 100)}¢` };
    } else if (v >= rule.value) {
      return { t: pt.t, price: exitAt(pt.t), trigger: v, play: lastPlay(plays, pt.t), reason: `reached ${Math.round(v * 100)}¢` };
    }
  }
  return null;
}

function lastPlay(plays: Play[], t: number): Play | undefined {
  for (let i = plays.length - 1; i >= 0; i--) if (plays[i].t <= t) return plays[i];
  return undefined;
}

/** What the result settles to once the game is over (markets resolve to 0 or 1). */
export function settle(series: PricePoint[]): number {
  const last = series.at(-1)?.p ?? 0.5;
  return last >= 0.9 ? 1 : last <= 0.1 ? 0 : last;
}
