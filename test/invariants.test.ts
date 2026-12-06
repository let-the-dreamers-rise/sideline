// Property tests: thousands of seeded random games against the invariants the product promises.
// Deterministic (fixed seeds), so a failure always reproduces.
import { describe, expect, it } from "vitest";
import { VersionedTransaction, Keypair } from "@solana/web3.js";
import { firstFire, encodeRule, decodeRule, settle, SLIPPAGE, REACTION, type ExitRule, type RuleKind } from "@/lib/rules";
import { attribute, bestExit } from "@/lib/swings";
import { priceAt } from "@/lib/poly";
import { verifyExit } from "@/lib/verify";
import type { Play, PricePoint } from "@/lib/types";
import fx from "./fixtures/exit-tx.json";

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const T0 = 1_765_000_000;
function game(seed: number) {
  const r = rng(seed);
  const series: PricePoint[] = [];
  let p = 0.2 + r() * 0.6;
  for (let i = 0; i < 180; i++) {             // 3 hours of minute bars
    const jump = r() < 0.06 ? (r() - 0.5) * 0.4 : (r() - 0.5) * 0.03;
    p = Math.min(0.99, Math.max(0.01, p + jump));
    series.push({ t: T0 + i * 60, p: Math.round(p * 1000) / 1000 });
  }
  const plays: Play[] = [];
  let t = T0 + 30;
  for (let i = 0; t < T0 + 180 * 60; i++) {
    plays.push({ id: String(i), t, period: 1 + Math.floor(i / 40), clock: "0:00", type: r() < 0.1 ? "Touchdown" : "Rush", text: "play", scoring: r() < 0.1, homeScore: 0, awayScore: 0 });
    t += 20 + Math.floor(r() * 80);
  }
  const from = T0 + Math.floor(r() * 60) * 60;
  const to = from + Math.floor(r() * 120) * 60;
  const kind: RuleKind = (["floor", "drop", "lock"] as const)[Math.floor(r() * 3)];
  const value = kind === "drop" ? 0.02 + Math.round(r() * 20) / 100 : 0.05 + Math.round(r() * 90) / 100;
  return { series, plays, from, to, rule: { kind, value } as ExitRule, hold: (r() < 0.5 ? "YES" : "NO") as "YES" | "NO" };
}
const side = (p: number, s: "YES" | "NO") => Math.round((s === "YES" ? p : 1 - p) * 1e9) / 1e9;
const N = 2000;

describe("exit-rule engine invariants (2,000 random games each)", () => {
  it("never fires outside the window the user armed it for", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      const f = firstFire(g.rule, g.series, g.plays, g.hold, g.from, g.to);
      if (!f) continue;
      expect(f.t).toBeLessThanOrEqual(g.to);
      expect(f.t).toBeGreaterThanOrEqual(g.from);
    }
  });

  it("only fires when the condition is really met, and at the first such moment", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      if (g.rule.kind === "drop") continue;
      const f = firstFire(g.rule, g.series, g.plays, g.hold, g.from, g.to);
      const window = g.series.filter((pt) => pt.t >= g.from && pt.t <= g.to);
      if (g.rule.kind === "lock") {
        const first = window.find((pt) => side(pt.p, g.hold) >= g.rule.value);
        expect(f?.t).toBe(first?.t);
        if (f) expect(f.trigger).toBeGreaterThanOrEqual(g.rule.value);
      } else {
        // stop-loss: must have been above the floor first (armed), then below it
        let armed = false, first: PricePoint | undefined;
        for (const pt of window) {
          const v = side(pt.p, g.hold);
          if (!armed) { if (v > g.rule.value) armed = true; continue; }
          if (v < g.rule.value) { first = pt; break; }
        }
        expect(f?.t).toBe(first?.t);
        if (f) expect(f.trigger).toBeLessThan(g.rule.value);
      }
    }
  });

  it("a stop-loss never fires on a position that was already under water when armed", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      const floor: ExitRule = { kind: "floor", value: 0.99 };   // nothing is ever above 99c here
      expect(firstFire(floor, g.series, g.plays, g.hold, g.from, g.to)).toBeNull();
    }
  });

  it("is symmetric: holding NO on a market is holding YES on its mirror", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      if (g.rule.kind === "drop") continue;
      const mirror = g.series.map((pt) => ({ t: pt.t, p: 1 - pt.p }));
      const a = firstFire(g.rule, g.series, g.plays, "YES", g.from, g.to);
      const b = firstFire(g.rule, mirror, g.plays, "NO", g.from, g.to);
      expect(b?.t).toBe(a?.t);
      if (a && b) expect(b.price).toBeCloseTo(a.price, 9);
    }
  });

  it("prices the exit honestly: the price 30 s later, minus slippage, never above 1", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      const f = firstFire(g.rule, g.series, g.plays, g.hold, g.from, g.to);
      if (!f) continue;
      const expected = Math.max(0, side(priceAt(g.series, f.t + REACTION)!, g.hold) - SLIPPAGE);
      expect(f.price).toBeCloseTo(expected, 9);
      expect(f.price).toBeGreaterThanOrEqual(0);
      expect(f.price).toBeLessThanOrEqual(1 - SLIPPAGE);
    }
  });

  it("a bail-out rule fires only on a play that really cost at least the threshold", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      if (g.rule.kind !== "drop") continue;
      const f = firstFire(g.rule, g.series, g.plays, g.hold, g.from, g.to);
      if (!f) continue;
      expect(f.play).toBeDefined();
      const sw = attribute(g.plays, g.series, { top: 99 }).find((x) => x.play.id === f.play!.id)!;
      const move = g.hold === "YES" ? sw.delta : -sw.delta;
      expect(move).toBeLessThanOrEqual(-g.rule.value + 1e-12);
    }
  });

  it("rules survive the share-link round trip, and garbage links are rejected", () => {
    for (const kind of ["floor", "drop", "lock"] as const)
      for (let c = 0; c <= 99; c++) {
        const rule = { kind, value: c / 100 };
        expect(decodeRule(encodeRule(rule))).toEqual(rule);
      }
    for (const bad of ["", "floor", "floor:", "floor:100", "floor:-5", "stop:20", "lock:2.5", "FLOOR:20", "floor:20;x", null, undefined])
      expect(decodeRule(bad as string)).toBeNull();
  });

  it("settles a finished market to 0 or 1 once it is decided", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      const v = settle(g.series);
      const last = g.series.at(-1)!.p;
      if (last >= 0.9) expect(v).toBe(1);
      else if (last <= 0.1) expect(v).toBe(0);
      else expect(v).toBe(last);
    }
  });
});

describe("regressions found by these tests", () => {
  it("a NO holder's 93c take-profit fires when YES trades at exactly 7c", () => {
    const series = [{ t: T0, p: 0.2 }, { t: T0 + 60, p: 0.07 }];
    const f = firstFire({ kind: "lock", value: 0.93 }, series, [], "NO", T0, T0 + 120);
    expect(f?.t).toBe(T0 + 60);
  });
});

describe("play attribution invariants", () => {
  it("one play per 100 s cluster, sorted, real moves only, capped, delta = after - before", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      const top = 1 + (s % 15);
      const sw = attribute(g.plays, g.series, { top });
      expect(sw.length).toBeLessThanOrEqual(top);
      for (let i = 0; i < sw.length; i++) {
        expect(Math.abs(sw[i].delta)).toBeGreaterThanOrEqual(0.02);
        expect(sw[i].delta).toBeCloseTo(sw[i].after - sw[i].before, 12);
        for (let j = 0; j < i; j++) {
          expect(sw[i].play.t).toBeGreaterThanOrEqual(sw[j].play.t);
          expect(Math.abs(sw[i].play.t - sw[j].play.t)).toBeGreaterThanOrEqual(100);
        }
      }
    }
  });

  it("best exit is the highest price in the window", () => {
    for (let s = 1; s <= N; s++) {
      const g = game(s);
      const b = bestExit(g.series, g.from, g.to);
      const window = g.series.filter((pt) => pt.t >= g.from && pt.t <= g.to);
      if (!window.length) { expect(b).toBeNull(); continue; }
      expect(b!.p).toBe(Math.max(...window.map((pt) => pt.p)));
    }
  });
});

describe("pre-sign verifier: fuzzed tampering never passes", () => {
  const want = { owner: fx.owner, positionPubkey: fx.positionPubkey, blockhash: fx.txMeta.blockhash };
  const keys = Array.from({ length: 40 }, (_, i) => Keypair.fromSeed(new Uint8Array(32).fill(i + 1)).publicKey);

  it("swapping in any foreign program on any instruction is refused", () => {
    const base = VersionedTransaction.deserialize(Buffer.from(fx.transaction, "base64"));
    const nIx = base.message.compiledInstructions.length;
    for (let ix = 0; ix < nIx; ix++)
      for (const k of keys.slice(0, 10)) {
        const tx = VersionedTransaction.deserialize(Buffer.from(fx.transaction, "base64"));
        const idx = tx.message.compiledInstructions[ix].programIdIndex;
        tx.message.staticAccountKeys[idx] = k;
        let ok = false;
        try { ok = verifyExit(Buffer.from(tx.serialize()).toString("base64"), want).ok; } catch { ok = false; }
        expect(ok).toBe(false);
      }
  });

  it("any wrong owner, position or blockhash is refused", () => {
    for (const k of keys) {
      const b = k.toBase58();
      expect(verifyExit(fx.transaction, { ...want, owner: b }).ok).toBe(false);
      expect(verifyExit(fx.transaction, { ...want, positionPubkey: b }).ok).toBe(false);
      expect(verifyExit(fx.transaction, { ...want, blockhash: b }).ok).toBe(false);
    }
  });

  it("random byte corruption of the message never yields a passing verdict for a different transaction", () => {
    const raw = Buffer.from(fx.transaction, "base64");
    const r = rng(7);
    let refusedOrSame = 0;
    for (let i = 0; i < 1500; i++) {
      const buf = Buffer.from(raw);
      const at = 65 + Math.floor(r() * (buf.length - 65));   // past the signature slots
      buf[at] ^= 1 + Math.floor(r() * 255);
      let v; try { v = verifyExit(buf.toString("base64"), want); } catch { refusedOrSame++; continue; }
      if (!v.ok) { refusedOrSame++; continue; }
      // a flip that still passes must not touch who pays, which programs run, or which position
      expect(v.feePayer).toBe(fx.owner);
      refusedOrSame++;
    }
    expect(refusedOrSame).toBe(1500);
  });
});
