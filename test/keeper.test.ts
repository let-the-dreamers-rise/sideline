import { describe, expect, it } from "vitest";
import { step, allowedEndpoint, DROP_WINDOW, type PosState } from "@/lib/keeper";
import { firstFire, type ExitRule } from "@/lib/rules";

function run(rule: ExitRule, bids: number[], dt = 60) {
  let st: PosState | undefined; const fires: number[] = [];
  bids.forEach((b, i) => { const r = step(rule, "x", st, b, 1000 + i * dt); st = r.state; if (r.fire) fires.push(i); });
  return fires;
}
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; }

describe("keeper step", () => {
  it("a stop-loss arms above the floor, fires once below it", () => {
    expect(run({ kind: "floor", value: 0.3 }, [0.2, 0.25, 0.4, 0.35, 0.29, 0.1, 0.05])).toEqual([4]);
  });
  it("never fires a stop-loss on a position that never rose above it", () => {
    expect(run({ kind: "floor", value: 0.3 }, [0.2, 0.1, 0.05])).toEqual([]);
  });
  it("take-profit fires at the first bid at or over the target, and only once", () => {
    expect(run({ kind: "lock", value: 0.85 }, [0.6, 0.84, 0.85, 0.9, 0.95])).toEqual([2]);
  });
  it("bail-out fires on a fast fall, not a slow one", () => {
    expect(run({ kind: "drop", value: 0.12 }, [0.6, 0.6, 0.45])).toEqual([2]);
    expect(run({ kind: "drop", value: 0.12 }, [0.6, 0.57, 0.54, 0.51, 0.48, 0.45], 60)).toEqual([]);
  });
  it("keeps only the last 3 minutes of bids", () => {
    let st: PosState | undefined;
    for (let i = 0; i < 50; i++) st = step({ kind: "drop", value: 0.5 }, "x", st, 0.5, i * 60).state;
    expect(st!.hist.every(([t]) => 49 * 60 - t <= DROP_WINDOW)).toBe(true);
  });
  it("a changed rule starts fresh (can fire again)", () => {
    let st = step({ kind: "lock", value: 0.8 }, "lock:80", undefined, 0.9, 0).state;
    expect(st.fired).toBe(true);
    const r = step({ kind: "lock", value: 0.85 }, "lock:85", st, 0.9, 60);
    expect(r.fire).toBeDefined();
  });
  it("agrees with the replay engine on floor and lock rules over 1,000 random bid paths", () => {
    for (let s = 1; s <= 1000; s++) {
      const r = rng(s);
      const rule: ExitRule = r() < 0.5 ? { kind: "floor", value: 0.1 + Math.round(r() * 60) / 100 } : { kind: "lock", value: 0.4 + Math.round(r() * 55) / 100 };
      let p = 0.2 + r() * 0.6; const bids: number[] = [];
      for (let i = 0; i < 120; i++) { p = Math.min(0.99, Math.max(0.01, p + (r() - 0.5) * 0.08)); bids.push(Math.round(p * 100) / 100); }
      const fires = run(rule, bids);
      const series = bids.map((b, i) => ({ t: 1000 + i * 60, p: b }));
      const f = firstFire(rule, series, [], "YES", 1000, 1000 + 119 * 60);
      expect(fires.length).toBeLessThanOrEqual(1);
      expect(fires[0] === undefined ? undefined : 1000 + fires[0] * 60).toBe(f?.t);
    }
  });
  it("only accepts real browser push services as endpoints", () => {
    expect(allowedEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(allowedEndpoint("https://web.push.apple.com/QG")).toBe(true);
    expect(allowedEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(allowedEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(allowedEndpoint("https://evil.com/fcm.googleapis.com")).toBe(false);
    expect(allowedEndpoint("https://fcm.googleapis.com.evil.com/x")).toBe(false);
    expect(allowedEndpoint("not a url")).toBe(false);
  });
});
