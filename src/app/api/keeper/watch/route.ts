// Opt-in: register (or refresh) this browser's push subscription with its wallet and exit rules.
import { PublicKey } from "@solana/web3.js";
import { decodeRule } from "@/lib/rules";
import { allowedEndpoint } from "@/lib/keeper";
import { keeperReady, rpc, type PushSub } from "@/lib/keeperdb";

export const dynamic = "force-dynamic";

function clean(b: { owner?: string; sub?: PushSub; defaultRule?: string; rules?: Record<string, string> }) {
  try { new PublicKey(b.owner ?? ""); } catch { return null; }
  const s = b.sub;
  if (!s?.endpoint || !allowedEndpoint(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth) return null;
  const ok = (c?: string) => c === "off" || decodeRule(c) != null;
  const rules: Record<string, string> = {};
  for (const [k, v] of Object.entries(b.rules ?? {}).slice(0, 100)) {
    try { new PublicKey(k); } catch { continue; }
    if (ok(v)) rules[k] = v;
  }
  return { owner: b.owner!, sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, def: ok(b.defaultRule) ? b.defaultRule! : "drop:12", rules };
}

export async function POST(req: Request) {
  if (!keeperReady()) return Response.json({ error: "The keeper is not switched on for this deployment." }, { status: 503 });
  const c = clean(await req.json().catch(() => ({})));
  if (!c) return Response.json({ error: "Needs a Solana wallet and a browser push subscription." }, { status: 400 });
  await rpc("sideline_watch", { p_owner: c.owner, p_sub: c.sub, p_default: c.def, p_rules: c.rules });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!keeperReady()) return Response.json({ ok: true });
  const { endpoint } = await req.json().catch(() => ({}));
  if (typeof endpoint === "string" && allowedEndpoint(endpoint)) await rpc("sideline_unwatch", { p_endpoint: endpoint });
  return Response.json({ ok: true });
}
