import type { Swing } from "./types";

const money = (n: number) => (n < 0 ? "−" : "+") + "$" + Math.abs(n).toFixed(2);
const pct = (p: number) => Math.round(p * 100) + "%";

export function fallbackLine(s: Swing, label: string, side: "YES" | "NO", contracts?: number): string {
  const youBefore = side === "YES" ? s.before : 1 - s.before;
  const youAfter = side === "YES" ? s.after : 1 - s.after;
  const usd = contracts ? (youAfter - youBefore) * contracts : undefined;
  const short = s.play.text.length > 110 ? s.play.text.slice(0, 107) + "…" : s.play.text;
  const dir = youAfter > youBefore ? "lifted" : "cut";
  return `${short} That ${dir} ${label}${side === "NO" ? " (NO)" : ""} from ${pct(youBefore)} to ${pct(youAfter)}${usd != null ? `, ${money(usd)} on your position` : ""}.`;
}

