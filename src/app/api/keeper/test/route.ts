// Sends one real push to the caller's own subscription, so they can see alerts arrive with the app closed.
import { allowedEndpoint } from "@/lib/keeper";
import { keeperReady, push, type PushSub } from "@/lib/keeperdb";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!keeperReady()) return Response.json({ error: "The keeper is not switched on for this deployment." }, { status: 503 });
  const { sub } = (await req.json().catch(() => ({}))) as { sub?: PushSub };
  if (!sub?.endpoint || !allowedEndpoint(sub.endpoint) || !sub.keys) return Response.json({ error: "No push subscription." }, { status: 400 });
  const ok = await push(sub, { title: "Sideline phone alerts are on", body: "When an exit rule fires during a game, it lands here, even with Sideline closed. Tap it to exit.", url: "/alerts", tag: "sideline-test" });
  return Response.json({ ok });
}
