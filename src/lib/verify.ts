// Pre-sign checks on the exit transaction Jupiter builds for a position.
// Sideline never signs anything itself, but it refuses to hand the wallet a transaction it can't explain:
// every check below is run on the raw bytes before the Sign button turns on.
import { PublicKey, VersionedTransaction } from "@solana/web3.js";

import { PREDICTION_PROGRAM } from "./chain";
export const JUP_PREDICTION_PROGRAM = PREDICTION_PROGRAM;
export const ALLOWED_PROGRAMS: Record<string, string> = {
  [JUP_PREDICTION_PROGRAM]: "Jupiter Prediction",
  ComputeBudget111111111111111111111111111111: "Compute Budget",
  ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL: "Associated Token Account",
};
const MAX_CU_PRICE_MICROLAMPORTS = BigInt(5_000_000); // a priority fee above this would cost the user real SOL for nothing

export interface Check { id: string; label: string; ok: boolean; detail: string }
export interface Verdict { ok: boolean; checks: Check[]; programs: string[]; bytes: number; feePayer: string }

export interface ExitExpect { owner: string; positionPubkey: string; blockhash?: string }

const b64 = (s: string) => (typeof Buffer !== "undefined" ? new Uint8Array(Buffer.from(s, "base64")) : Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

export function verifyExit(txBase64: string, want: ExitExpect): Verdict {
  const raw = b64(txBase64);
  const tx = VersionedTransaction.deserialize(raw);
  const m = tx.message;
  const keys = m.staticAccountKeys.map((k) => k.toBase58());
  const nSig = m.header.numRequiredSignatures;
  const signers = keys.slice(0, nSig);
  const ixs = m.compiledInstructions;
  const programs = [...new Set(ixs.map((ix) => keys[ix.programIdIndex]))];
  const checks: Check[] = [];
  const add = (id: string, label: string, ok: boolean, detail: string) => checks.push({ id, label, ok, detail });

  let ownerOk = false;
  try { ownerOk = new PublicKey(want.owner).toBase58() === keys[0]; } catch { /* bad input */ }
  add("payer", "You pay the fee", ownerOk,
    ownerOk ? `fee payer ${short(keys[0])}` : `fee payer is ${short(keys[0])}, not the position owner`);

  const unsigned = signers.filter((_, i) => !tx.signatures[i]?.some((b) => b !== 0));
  add("sigs", "Only your signature is missing", unsigned.length === 1 && unsigned[0] === keys[0],
    `Jupiter co-signed, ${unsigned.length} left`);

  const unknown = programs.filter((p) => !ALLOWED_PROGRAMS[p]);
  add("programs", "Calls Jupiter Prediction only", unknown.length === 0 && programs.includes(JUP_PREDICTION_PROGRAM),
    unknown.length ? `unexpected program ${short(unknown[0])}` : `${programs.length} programs, all known`);

  const jupIx = ixs.filter((ix) => keys[ix.programIdIndex] === JUP_PREDICTION_PROGRAM);
  const touchesPos = jupIx.some((ix) => ix.accountKeyIndexes.some((i) => keys[i] === want.positionPubkey)) || keys.includes(want.positionPubkey);
  add("position", "This exact position", touchesPos, touchesPos ? `position ${short(want.positionPubkey)}` : "position account not referenced");

  // compute-budget: decode the price instruction (discriminator 3, u64 microlamports)
  let cuPrice = BigInt(0), cuLimit = 0;
  for (const ix of ixs) {
    if (keys[ix.programIdIndex] !== "ComputeBudget111111111111111111111111111111") continue;
    const d = ix.data;
    if (d[0] === 3 && d.length >= 9) cuPrice = new DataView(d.buffer, d.byteOffset + 1, 8).getBigUint64(0, true);
    if (d[0] === 2 && d.length >= 5) cuLimit = new DataView(d.buffer, d.byteOffset + 1, 4).getUint32(0, true);
  }
  const feeLamports = Number((cuPrice * BigInt(cuLimit || 200_000)) / BigInt(1_000_000)) + 5000 * nSig;
  add("fee", "Fee is tiny", cuPrice <= MAX_CU_PRICE_MICROLAMPORTS,
    `at most ${(feeLamports / 1e9).toFixed(6)} SOL (${cuLimit ? cuLimit.toLocaleString() : "default"} CU)`);

  if (want.blockhash) add("fresh", "Fresh blockhash", m.recentBlockhash === want.blockhash, `blockhash ${m.recentBlockhash.slice(0, 8)}…`);

  return { ok: checks.every((c) => c.ok), checks, programs, bytes: raw.length, feePayer: keys[0] };
}

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
