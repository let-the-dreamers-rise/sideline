// The keeper: the same exit rules, evaluated server-side every minute on live Jupiter bids,
// so the alert reaches a phone even when Sideline is closed. Pure step function, state kept per position.
import type { ExitRule } from "./rules";
import { describe as describeRule } from "./rules";

export interface PosState { code: string; armed: boolean; fired: boolean; hist: [number, number][] } // hist: [unix s, your-side bid]
export interface Step { state: PosState; fire?: { reason: string; price: number } }

export const DROP_WINDOW = 180;   // a bail-out "one play" is a fall inside 3 minutes of live bids

const r9 = (x: number) => Math.round(x * 1e9) / 1e9;

/** Advance one position by one observed bid (your side, 0..1). Fires at most once per rule. */
export function step(rule: ExitRule, code: string, prev: PosState | undefined, bid: number, now: number): Step {
  const fresh = !prev || prev.code !== code;
  const s: PosState = fresh ? { code, armed: rule.kind === "lock", fired: false, hist: [] } : { ...prev, hist: [...prev.hist] };
  const p = r9(bid);
  s.hist = [...s.hist.filter(([t]) => now - t <= DROP_WINDOW), [now, p]];
  if (s.fired || !(p > 0)) return { state: s };

  if (rule.kind === "lock" && p >= rule.value) return fireNow(s, `Reached ${Math.round(p * 100)}¢. ${describeRule(rule)}.`, p);
  if (rule.kind === "floor") {
    if (!s.armed) { if (p > rule.value) s.armed = true; return { state: s }; }
    if (p < rule.value) return fireNow(s, `Fell to ${Math.round(p * 100)}¢, under your ${Math.round(rule.value * 100)}¢ stop.`, p);
  }
  if (rule.kind === "drop") {
    const peak = Math.max(...s.hist.map(([, v]) => v));
    if (r9(peak - p) >= rule.value) return fireNow(s, `Lost ${Math.round((peak - p) * 100)}¢ in under 3 minutes (${Math.round(peak * 100)}¢ → ${Math.round(p * 100)}¢).`, p);
  }
  return { state: s };
}

function fireNow(s: PosState, reason: string, price: number): Step {
  return { state: { ...s, fired: true }, fire: { reason, price } };
}

/** Which push services a subscription may point at (no arbitrary URLs from the client). */
export function allowedEndpoint(u: string): boolean {
  try {
    const h = new URL(u);
    return h.protocol === "https:" && /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com|updates\.push\.services\.mozilla\.com)$/.test(h.hostname);
  } catch { return false; }
}
