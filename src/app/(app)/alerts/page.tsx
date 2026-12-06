"use client";
// Alert inbox: rules that fired, big swings on money you hold, exits you sent.
import { blinkUrl } from "@/lib/actions";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Empty, PageHeader, timeAgo } from "@/components/ui";
import { clearAlerts, markRead, pushAlert, setPrefs, useStore, type AlertKind } from "@/lib/store";
import { usd } from "@/lib/fmt";

const KIND: Record<AlertKind, { name: string; dot: string }> = {
  rule: { name: "Rule fired", dot: "bg-amber" },
  swing: { name: "Swing", dot: "bg-sky" },
  exit: { name: "Exit sent", dot: "bg-up" },
  info: { name: "Info", dot: "bg-dim" },
};

export default function Alerts() {
  const alerts = useStore((s) => s.alerts);
  const prefs = useStore((s) => s.prefs);
  const [filter, setFilter] = useState<"all" | AlertKind>("all");
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  useEffect(() => { setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);

  const list = useMemo(() => alerts.filter((a) => filter === "all" || a.kind === filter), [alerts, filter]);
  const groups = useMemo(() => {
    const m = new Map<string, typeof list>();
    for (const a of list) {
      const d = new Date(a.t).toDateString() === new Date().toDateString() ? "Today" : new Date(a.t).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
      m.set(d, [...(m.get(d) ?? []), a]);
    }
    return [...m.entries()];
  }, [list]);
  const unread = alerts.filter((a) => !a.read).length;

  async function enable() {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setPerm(p);
    setPrefs({ notify: p === "granted" });
    if (p === "granted") pushAlert({ id: `info:on:${Date.now()}`, t: Date.now(), kind: "info", title: "Phone and desktop alerts are on", body: "You will get a notification when a rule fires or a play swings your money while Sideline is open." });
  }

  return (
    <>
      <PageHeader kicker="Alerts" title={unread ? `${unread} new` : "All caught up"}
        sub="Rules that fired, plays that swung money you hold, and exits you sent. Alerts arrive while Sideline is open in a tab or on your phone's home screen."
        right={<>
          {unread > 0 && <button onClick={() => markRead()} className="press rounded-lg border border-line px-3 py-2 text-[13px] text-mute hover:text-ink">Mark all read</button>}
          {alerts.length > 0 && <button onClick={() => { if (confirm("Clear every alert?")) clearAlerts(); }} className="press rounded-lg border border-line px-3 py-2 text-[13px] text-mute hover:text-ink">Clear</button>}
        </>} />

      <div className="glass-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <div className="text-[13px] font-semibold">Notifications {perm === "granted" && prefs.notify ? <span className="text-up">on</span> : <span className="text-mute">off</span>}</div>
          <div className="text-[12px] text-mute">Swing alerts fire when one play moves your side {prefs.swingCents}¢ or more. <Link href="/settings" className="underline underline-offset-2">Change</Link></div>
        </div>
        {perm === "unsupported" ? <span className="text-[12px] text-dim">This browser has no notifications. On iPhone, add Sideline to the home screen first.</span>
          : perm === "denied" ? <span className="text-[12px] text-down">Blocked in browser settings</span>
          : perm === "granted" && prefs.notify ? <button onClick={() => setPrefs({ notify: false })} className="press rounded-lg border border-line px-3 py-2 text-[13px] text-mute hover:text-ink">Turn off</button>
          : <button onClick={enable} className="press rounded-lg bg-gradient-to-b from-[#ffc56b] to-[#ffad33] px-4 py-2 text-[13px] font-bold text-bg">Turn on notifications</button>}
      </div>

      <div className="mb-4 flex gap-1.5">
        {(["all", "rule", "swing", "exit"] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k} className={`press rounded-lg border px-3 py-1.5 text-[13px] ${filter === k ? "border-amber bg-amber/10 text-amber" : "border-line text-mute hover:text-ink"}`}>
            {k === "all" ? "All" : KIND[k].name}{k !== "all" && ` · ${alerts.filter((a) => a.kind === k).length}`}
          </button>
        ))}
      </div>

      {!list.length && <Empty title="No alerts yet" body="Set an exit rule and watch a live game you hold. Every rule that fires and every big swing lands here, with the play that caused it." cta={{ href: "/rules", label: "Set exit rules" }} />}

      {groups.map(([day, items]) => (
        <section key={day} className="mb-6">
          <h2 className="mb-2 text-[11px] uppercase tracking-wider text-mute">{day}</h2>
          <ul className="glass-card divide-y divide-line/70 overflow-hidden rounded-2xl">
            {items.map((a) => (
              <li key={a.id} className={`flex gap-3 px-4 py-3.5 ${a.read ? "" : "bg-white/[0.025]"}`} onMouseEnter={() => !a.read && markRead(a.id)}>
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${KIND[a.kind].dot}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className={`font-semibold ${a.read ? "" : "text-ink"}`}>{a.title}</span>
                    <span className="text-[12px] text-dim">{timeAgo(a.t)}</span>
                  </div>
                  <p className="mt-0.5 text-[13px] leading-snug text-mute">{a.body}</p>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-[12px]">
                    <span className="text-dim">{KIND[a.kind].name}{a.usd != null && a.kind !== "swing" ? ` · ${usd(a.usd)}` : ""}</span>
                    {a.eventId && <Link href={`/g/${a.eventId}`} className="text-amber underline-offset-2 hover:underline">{a.kind === "rule" ? "Open game room to exit" : "Game room"}</Link>}
                    {a.kind === "rule" && a.owner && a.positionPubkey && <a href={blinkUrl(location.origin, a.owner, a.positionPubkey)} target="_blank" rel="noreferrer" className="text-up underline-offset-2 hover:underline" title="A Solana Action: sign the checked exit in any wallet, on any device">Exit from any wallet (Blink)</a>}
                    {a.sig && <a href={`https://solscan.io/tx/${a.sig}`} target="_blank" rel="noreferrer" className="text-mute underline underline-offset-2">Solscan</a>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
