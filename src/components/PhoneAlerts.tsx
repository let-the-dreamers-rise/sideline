"use client";
// "Alert my phone": hands the active wallet's exit rules to the server keeper, which checks live bids
// every minute and pushes to this device when a rule fires, even with Sideline closed.
import { useEffect, useState } from "react";
import { disablePhone, enablePhone, phoneState, syncPhone, testPhone, type PhoneState } from "@/lib/phone";
import { useStore } from "@/lib/store";

type Stats = { on: boolean; watches?: number; alertsSent?: number; lastTick?: string | null; ticks24h?: number; schedule?: string };

function ago(iso?: string | null) {
  if (!iso) return "not yet";
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 90 ? `${s}s ago` : `${Math.round(s / 60)} min ago`;
}

export function PhoneAlertsSync() {
  const key = useStore((s) => JSON.stringify([s.active, s.defaultRule, s.rules]));
  useEffect(() => { const t = setTimeout(() => { syncPhone(); }, 1200); return () => clearTimeout(t); }, [key]);
  return null;
}

export default function PhoneAlerts() {
  const active = useStore((s) => s.active);
  const [st, setSt] = useState<PhoneState | "loading">("loading");
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const refresh = () => {
    phoneState().then(setSt).catch(() => setSt("unsupported"));
    fetch("/api/keeper").then((r) => r.json()).then(setStats).catch(() => setStats({ on: false }));
  };
  useEffect(refresh, []);

  const run = async (f: () => Promise<string | null | void>) => {
    setBusy(true); setNote(null);
    try { const e = await f(); if (e) setNote(e); } catch (e) { setNote(String((e as Error).message ?? e)); }
    setBusy(false); refresh();
  };

  const btn = "press rounded-lg px-3 py-2 text-[13px] font-semibold disabled:opacity-50";
  return (
    <div className="space-y-3 text-[13px]">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[12px] ${st === "on" ? "border-up/50 text-up" : "border-line text-mute"}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${st === "on" ? "bg-up animate-pulse" : "bg-mute"}`} />
          {st === "on" ? "On for this device" : st === "loading" ? "Checking…" : "Off"}
        </span>
        {st === "off" && <button disabled={busy || !active} onClick={() => run(enablePhone)} className={`${btn} bg-amber text-black`}>Alert this phone when a rule fires</button>}
        {st === "on" && <>
          <button disabled={busy} onClick={() => run(async () => { if (!(await testPhone())) return "The test alert did not go through."; setNote("Sent. It should arrive in a few seconds, even if you close this tab."); })} className={`${btn} border border-line text-ink`}>Send a test alert</button>
          <button disabled={busy} onClick={() => run(disablePhone)} className={`${btn} text-mute underline`}>Turn off</button>
        </>}
      </div>
      {st === "ios-install" && <p className="text-mute">On iPhone, add Sideline to your Home Screen first (Share, then Add to Home Screen), open it from there, and turn this on.</p>}
      {st === "blocked" && <p className="text-mute">Notifications are blocked for this site. Allow them in your browser&apos;s site settings, then come back.</p>}
      {st === "unsupported" && <p className="text-mute">This browser can&apos;t receive push alerts. Chrome, Edge, Firefox and installed Safari can.</p>}
      {st === "keeper-off" && <p className="text-mute">The keeper is offline right now. Alerts still work while Sideline is open.</p>}
      {!active && st === "off" && <p className="text-mute">Watch a wallet first, so the keeper knows which positions to follow.</p>}
      {note && <p className="text-amber">{note}</p>}
      {stats?.on && (
        <p className="num text-[12px] text-dim">
          Keeper: checks live bids {stats.schedule ?? "every minute"} · last run {ago(stats.lastTick)} · {stats.ticks24h ?? 0} runs in 24h · {stats.watches ?? 0} devices · {stats.alertsSent ?? 0} alerts sent
        </p>
      )}
      <p className="text-[12px] text-dim">Sends only your wallet address, your exit rules and this browser&apos;s push address. Never a key; the exit is still signed by you.</p>
    </div>
  );
}
