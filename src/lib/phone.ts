"use client";
// Phone alerts: this browser's push subscription, registered with the keeper together with
// the active wallet and its exit rules. Opt-in, and removable in one tap.
import { getState } from "./store";

const FLAG = "sideline-phone-alerts";
export type PhoneState = "unsupported" | "ios-install" | "off" | "on" | "blocked" | "keeper-off";

const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIOS = () => typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

function b64ToBytes(b64: string) {
  const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(s); const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
}

export async function phoneState(): Promise<PhoneState> {
  if (!supported()) return isIOS() && !standalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const k = await fetch("/api/keeper").then((r) => r.json()).catch(() => ({ on: false }));
  if (!k.on) return "keeper-off";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub && localStorage.getItem(FLAG) === "1" ? "on" : "off";
}

function payload(sub: PushSubscription) {
  const s = getState();
  const rules: Record<string, string> = {};
  for (const [pk, r] of Object.entries(s.rules)) rules[pk] = r.paused ? "off" : r.rule ?? s.defaultRule;
  return { owner: s.active, sub: sub.toJSON(), defaultRule: s.defaultRule, rules };
}

export async function enablePhone(): Promise<string | null> {
  if (!getState().active) return "Watch a wallet first, so the keeper knows which positions to follow.";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "Notifications are blocked for this site in your browser settings.";
  const k = await fetch("/api/keeper").then((r) => r.json());
  if (!k.on || !k.vapidPublicKey) return "The keeper is offline right now.";
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.vapidPublicKey) }));
  const r = await fetch("/api/keeper/watch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(sub)) });
  if (!r.ok) return (await r.json().catch(() => ({}))).error ?? "Could not reach the keeper.";
  localStorage.setItem(FLAG, "1");
  return null;
}

export async function disablePhone() {
  localStorage.removeItem(FLAG);
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/keeper/watch", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

/** Re-send wallet + rules after they change (no-op when phone alerts are off). */
export async function syncPhone() {
  if (!supported() || localStorage.getItem(FLAG) !== "1" || !getState().active) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/keeper/watch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(sub)) }).catch(() => {});
}

export async function testPhone(): Promise<boolean> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return false;
  const r = await fetch("/api/keeper/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON() }) });
  return r.ok && (await r.json()).ok;
}
