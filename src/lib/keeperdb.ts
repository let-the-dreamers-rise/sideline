// Server-only: the keeper's store (Postgres via Supabase RPCs) and Web Push sender.
// Watches hold a wallet address, its exit rules and a browser push subscription. Nothing else.
import webpush from "web-push";

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_ANON_KEY;
export const SECRET = process.env.KEEPER_SECRET ?? "";
export const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY ?? "";

export const keeperReady = () => Boolean(URL_ && KEY && SECRET && VAPID_PUBLIC && VAPID_PRIVATE);

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST", cache: "no-store",
    headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const t = await r.text();
  return (t ? JSON.parse(t) : null) as T;
}

export interface PushSub { endpoint: string; keys: { p256dh: string; auth: string } }
export interface Watch { endpoint: string; owner: string; sub: PushSub; default_rule: string; rules: Record<string, string>; state: Record<string, unknown> }

let vapidSet = false;
/** Returns false when the browser has dropped the subscription (410/404): the caller removes the watch. */
export async function push(sub: PushSub, payload: { title: string; body: string; url: string; tag?: string }): Promise<boolean> {
  if (!vapidSet) { webpush.setVapidDetails("https://sideline-smoky.vercel.app/about", VAPID_PUBLIC, VAPID_PRIVATE); vapidSet = true; }
  try {
    await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 600, urgency: "high" });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return false;
    throw e;
  }
}
