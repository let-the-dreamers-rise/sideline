import { describe, expect, it } from "vitest";
import { VersionedTransaction } from "@solana/web3.js";
import fx from "./fixtures/exit-tx.json";
import { verifyExit } from "@/lib/verify";

// fx is a real exit transaction Jupiter built for a public mainnet wallet (never signed).
const want = { owner: fx.owner, positionPubkey: fx.positionPubkey, blockhash: fx.txMeta.blockhash };

describe("verifyExit on a real Jupiter exit", () => {
  it("passes every check", () => {
    const v = verifyExit(fx.transaction, want);
    expect(v.checks.filter((c) => !c.ok)).toEqual([]);
    expect(v.ok).toBe(true);
    expect(v.feePayer).toBe(fx.owner);
    expect(v.programs).toContain("3ZZuTbwC6aJbvteyVxXUS7gtFYdf7AuXeitx6VyvjvUp");
  });

  it("refuses when the fee payer is not the position owner", () => {
    const v = verifyExit(fx.transaction, { ...want, owner: "11111111111111111111111111111111" });
    expect(v.ok).toBe(false);
    expect(v.checks.find((c) => c.id === "payer")?.ok).toBe(false);
  });

  it("refuses when the transaction is for a different position", () => {
    const v = verifyExit(fx.transaction, { ...want, positionPubkey: "So11111111111111111111111111111111111111112" });
    expect(v.checks.find((c) => c.id === "position")?.ok).toBe(false);
  });

  it("refuses a stale blockhash", () => {
    const v = verifyExit(fx.transaction, { ...want, blockhash: "11111111111111111111111111111111" });
    expect(v.checks.find((c) => c.id === "fresh")?.ok).toBe(false);
  });

  it("refuses a transaction that calls an unknown program", () => {
    const tx = VersionedTransaction.deserialize(Buffer.from(fx.transaction, "base64"));
    // point the first instruction at an account that is not an allowed program
    const bogus = tx.message.staticAccountKeys.findIndex((k) => k.toBase58() === fx.owner);
    tx.message.compiledInstructions[0].programIdIndex = bogus;
    const v = verifyExit(Buffer.from(tx.serialize()).toString("base64"), want);
    expect(v.checks.find((c) => c.id === "programs")?.ok).toBe(false);
    expect(v.ok).toBe(false);
  });

  it("refuses when someone else's signature is still missing", () => {
    const tx = VersionedTransaction.deserialize(Buffer.from(fx.transaction, "base64"));
    tx.signatures[1] = new Uint8Array(64); // wipe Jupiter's co-signature
    const v = verifyExit(Buffer.from(tx.serialize()).toString("base64"), want);
    expect(v.checks.find((c) => c.id === "sigs")?.ok).toBe(false);
  });
});
