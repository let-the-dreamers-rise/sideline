// The keeper tick. A Postgres cron job (pg_cron + pg_net) calls this every minute.
// For each watched wallet: read live positions from Jupiter, advance each position's exit rule
// one step on its current bid, and push a phone alert when one fires. State lives in Postgres.
import { getPositions } from "@/lib/jup";
import { decodeRule } from "@/lib/rules";
import { step, type PosState } from "@/lib/keeper";
import { cents } from "@/lib/fmt";
import { keeperReady, push, rpc, SECRET, type Watch } from "@/lib/keeperdb";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!keeperReady()) return Response.json({ error: "keeper off" }, { status: 503 });
  if (req.headers.get("x-keeper-secret") !== SECRET) return Response.json({ error: "denied" }, { status: 401 });
  const t0 = Date.now();
  const watches = await rpc<Watch[]>("sideline_due", { p_secret: SECRET });
  let positions = 0, fired = 0;
  const byOwner = new Map<string, Awaited<ReturnType<typeof getPositions>>["positions"]>();

  for (const w of watches) {
    if (Date.now() - t0 > 45_000) break;
    let list = byOwner.get(w.owner);
    if (!list) {
      try { list = (await getPositions(w.owner)).positions; } catch { continue; }
      byOwner.set(w.owner, list);
    }
    const now = Math.floor(Date.now() / 1000);
    const state: Record<string, PosState> = {};
    let sent = 0, gone = false;
    for (const p of list) {
      if (!p.isLive || p.status !== "open") continue;          // game-day only
      const code = w.rules[p.pubkey] ?? w.default_rule;
      const rule = code === "off" ? null : decodeRule(code);
      if (!rule) continue;
      positions++;
      const r = step(rule, code, w.state[p.pubkey] as PosState | undefined, p.sellPrice, now);
      state[p.pubkey] = r.state;
      if (r.fire && !gone) {
        const usd = (p.contracts * p.sellPrice).toFixed(2);
        const ok = await push(w.sub, {
          title: `Exit rule fired · ${p.label} ${p.side}`,
          body: `${r.fire.reason} Exit now for about $${usd} at ${cents(p.sellPrice)}. Checked before you sign.`,
          url: `/g/${encodeURIComponent(p.eventId)}`,
          tag: `rule:${p.pubkey}`,
        }).catch(() => true);
        if (!ok) gone = true; else { sent++; fired++; }
      }
    }
    if (gone) await rpc("sideline_unwatch", { p_endpoint: w.endpoint });
    else await rpc("sideline_save", { p_secret: SECRET, p_endpoint: w.endpoint, p_state: state, p_sent: sent });
  }
  const ms = Date.now() - t0;
  await rpc("sideline_tick_log", { p_secret: SECRET, p_watches: watches.length, p_positions: positions, p_fired: fired, p_ms: ms });
  return Response.json({ watches: watches.length, positions, fired, ms });
}
