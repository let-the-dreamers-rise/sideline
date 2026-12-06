// Solana Action (Blink) for an exit: any Actions-aware wallet can show it and sign it, on a phone,
// without opening Sideline. The transaction is built by Jupiter and checked by Sideline's verifier
// before it is handed to the wallet; anything that fails a check is refused, never returned.
import { Connection, PublicKey, VersionedTransaction } from "@solana/web3.js";
import { getPositions, jpost } from "@/lib/jup";
import { verifyExit } from "@/lib/verify";
import { ACTION_HEADERS, actionError, actionJson } from "@/lib/actions";
import { cents, usd } from "@/lib/fmt";

export const dynamic = "force-dynamic";

function params(req: Request) {
  const u = new URL(req.url);
  const owner = u.searchParams.get("owner") ?? "";
  const position = u.searchParams.get("position") ?? "";
  try { new PublicKey(owner); new PublicKey(position); } catch { return null; }
  return { owner, position, origin: u.origin };
}

export const OPTIONS = () => new Response(null, { headers: ACTION_HEADERS });

export async function GET(req: Request) {
  const q = params(req);
  if (!q) return actionError("owner and position must be Solana addresses");
  try {
    const { positions } = await getPositions(q.owner);
    const p = positions.find((x) => x.pubkey === q.position);
    if (!p) return actionError("That position is not open in this wallet any more.", 404);
    const value = p.contracts * p.sellPrice;
    const open = p.status === "open" && p.sellPrice > 0.001;
    return actionJson({
      type: "action",
      icon: `${q.origin}/api/card`,
      title: `Exit ${p.label} ${p.side} · ${p.eventTitle}`,
      description: `Sell ${p.contracts.toFixed(2)} contracts at the ${cents(p.sellPrice)} bid, about ${usd(value)}. Built by Jupiter, checked by Sideline before your wallet opens: fee payer, signers, programs, position and blockhash. Nothing moves until you sign.`,
      label: open ? `Exit for ~${usd(value)}` : "No bid right now",
      disabled: !open,
      links: { actions: [{ type: "transaction", label: open ? `Exit for ~${usd(value)}` : "No bid right now", href: `/api/actions/exit?owner=${q.owner}&position=${q.position}` }] },
    });
  } catch (e) {
    return actionError(`Jupiter did not answer: ${(e as Error).message}`, 502);
  }
}

export async function POST(req: Request) {
  const q = params(req);
  if (!q) return actionError("owner and position must be Solana addresses");
  let account = "";
  try { account = ((await req.json()) as { account?: string }).account ?? ""; } catch { /* handled below */ }
  // Only the owner can exit: a Blink shared to anyone else is inert.
  if (account !== q.owner) return actionError("Only the wallet that holds this position can exit it. Connect that wallet.", 403);
  try {
    const r = await jpost<{ transaction?: string; txMeta?: { blockhash?: string } }>(`/positions/${q.position}`, { ownerPubkey: q.owner }, "DELETE");
    if (!r.transaction) return actionError("Jupiter did not return a transaction.", 502);
    const v = verifyExit(r.transaction, { owner: q.owner, positionPubkey: q.position, blockhash: r.txMeta?.blockhash });
    if (!v.ok) {
      const bad = v.checks.filter((c) => !c.ok).map((c) => c.label).join(", ");
      return actionError(`Refused: the transaction failed Sideline's checks (${bad}). Nothing was sent to your wallet.`, 422);
    }
    // 7th check: dry-run it on mainnet right now (no signature, nothing sent).
    const conn = new Connection(process.env.RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
    const sim = await conn.simulateTransaction(VersionedTransaction.deserialize(Buffer.from(r.transaction, "base64")), { sigVerify: false, replaceRecentBlockhash: true }).catch(() => null);
    if (sim?.value.err) return actionError("Refused: Jupiter's program rejects this exit in a mainnet dry run right now. Nothing was sent to your wallet.", 422);
    const n = v.checks.length + (sim ? 1 : 0);
    return actionJson({ type: "transaction", transaction: r.transaction, message: `Checked before you sign: ${n}/${n} passed${sim ? `, incl. a mainnet dry run (${sim.value.unitsConsumed ?? "?"} CU)` : ""}. Sign to sell; nothing moves until you do.` });
  } catch (e) {
    return actionError(`Could not build the exit: ${(e as Error).message}`, 502);
  }
}
