import { describe, expect, it } from "vitest";
import type { Play, PricePoint } from "@/lib/types";
import { attribute } from "@/lib/swings";
import { firstFire, settle, encodeRule, decodeRule, SLIPPAGE, REACTION } from "@/lib/rules";
import { priceAt } from "@/lib/poly";

const play = (t: number, type: string, extra: Partial<Play> = {}): Play =>
  ({ id: `p${t}`, t, period: 1, clock: "10:00", type, text: type, awayScore: 0, homeScore: 0, scoring: false, ...extra });
// minute bars: 0.50 until t=600, a goal at t=600 jumps it to 0.70, a red card at t=1800 drops it to 0.40
const series: PricePoint[] = Array.from({ length: 60 }, (_, i) => {
  const t = i * 60;
  return { t, p: t < 630 ? 0.5 : t < 1830 ? 0.7 : 0.4 };
});
const plays = [play(300, "Pass"), play(600, "Goal", { scoring: true }), play(1200, "Throw-in"), play(1800, "Red Card")];

describe("swing attribution", () => {
  it("ties each price jump to the play that caused it, and ignores quiet plays", () => {
    const s = attribute(plays, series);
    expect(s.map((x) => x.play.type)).toEqual(["Goal", "Red Card"]);
    expect(s[0].delta).toBeCloseTo(0.2);
    expect(s[1].delta).toBeCloseTo(-0.3);
  });
  it("ranks scoring plays up when trimming to top N", () => {
    // the red card moved the price more (30¢ vs 20¢), but a scoring play carries extra weight
    expect(attribute(plays, series, { top: 1 }).map((x) => x.play.type)).toEqual(["Goal"]);
  });
  it("never picks two plays inside the same two-minute cluster", () => {
    const crowded = [...plays, play(620, "Shot"), play(1810, "Foul")];
    const ts = attribute(crowded, series).map((x) => x.play.t);
    for (let i = 1; i < ts.length; i++) expect(ts[i] - ts[i - 1]).toBeGreaterThanOrEqual(100);
  });
});

describe("exit rules", () => {
  it("bail-out fires on the play that costs enough, with reaction time and slippage priced in", () => {
    const f = firstFire({ kind: "drop", value: 0.2 }, series, plays, "YES", 0, 3600)!;
    expect(f.play?.type).toBe("Red Card");
    expect(f.price).toBeCloseTo((priceAt(series, f.t + REACTION) ?? 0) - SLIPPAGE);
  });
  it("bail-out sees the same play as a gain for the NO side, so it does not fire", () => {
    expect(firstFire({ kind: "drop", value: 0.25 }, series, plays, "NO", 0, 1700)).toBeNull();
  });
  it("take-profit fires when the side reaches the level", () => {
    const f = firstFire({ kind: "lock", value: 0.7 }, series, plays, "YES", 0, 3600)!;
    expect(f.t).toBe(660);
    expect(f.trigger).toBeCloseTo(0.7);
  });
  it("stop-loss only arms once the price has been above the floor", () => {
    const low: PricePoint[] = series.map((p) => ({ ...p, p: 0.2 }));
    expect(firstFire({ kind: "floor", value: 0.25 }, low, plays, "YES", 0, 3600)).toBeNull();
    expect(firstFire({ kind: "floor", value: 0.45 }, series, plays, "YES", 0, 3600)?.trigger).toBeCloseTo(0.4);
  });
  it("never fires in the future of the replay head", () => {
    expect(firstFire({ kind: "drop", value: 0.2 }, series, plays, "YES", 0, 1850)).toBeNull();
  });
  it("encodes and decodes rules, rejecting junk", () => {
    expect(decodeRule(encodeRule({ kind: "lock", value: 0.85 }))).toEqual({ kind: "lock", value: 0.85 });
    expect(decodeRule("lock:850")).toBeNull();
    expect(decodeRule(null)).toBeNull();
  });
  it("settles finished markets to 0 or 1", () => {
    expect(settle([{ t: 0, p: 0.97 }])).toBe(1);
    expect(settle([{ t: 0, p: 0.03 }])).toBe(0);
    expect(settle([{ t: 0, p: 0.5 }])).toBe(0.5);
  });
});
