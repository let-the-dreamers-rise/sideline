// Public keeper status: is it on, when did it last run, how many wallets it watches. No addresses.
import { keeperReady, rpc, VAPID_PUBLIC } from "@/lib/keeperdb";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!keeperReady()) return Response.json({ on: false });
  try {
    const s = await rpc<Record<string, unknown>>("sideline_stats", {});
    return Response.json({ on: true, vapidPublicKey: VAPID_PUBLIC, schedule: "every minute (Postgres pg_cron)", ...s });
  } catch (e) {
    return Response.json({ on: false, error: String(e).slice(0, 120) });
  }
}
