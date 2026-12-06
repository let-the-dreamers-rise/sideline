"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, RuleChips } from "@/components/ui";
import { exportState, renameWallet, resetAll, setActive, setDefaultRule, setPrefs, unwatch, useStore } from "@/lib/store";
import { LEAGUE_NAME, short } from "@/lib/fmt";
import PhoneAlerts from "@/components/PhoneAlerts";

export default function Settings() {
  const wallets = useStore((s) => s.wallets);
  const active = useStore((s) => s.active);
  const def = useStore((s) => s.defaultRule);
  const prefs = useStore((s) => s.prefs);
  const [perm, setPerm] = useState<string>("default");
  useEffect(() => { setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);

  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportState()], { type: "application/json" }));
    a.download = "sideline-settings.json"; a.click();
  };

  return (
    <>
      <PageHeader kicker="Settings" title="Settings" sub="Everything here is stored in this browser only. Sideline has no account. The one exception is phone alerts, which you switch on yourself." />
      <div className="space-y-5">
        <Card title="Wallets you watch" sub="The active wallet drives Portfolio, Rules and History.">
          {!wallets.length && <p className="text-[13px] text-mute">None yet. <Link href="/portfolio" className="text-amber underline">Add a wallet</Link></p>}
          <ul className="divide-y divide-line">
            {wallets.map((w) => (
              <li key={w.addr} className="flex flex-wrap items-center gap-3 py-2.5">
                <input defaultValue={w.label} onBlur={(e) => e.target.value.trim() && renameWallet(w.addr, e.target.value.trim())} aria-label="Wallet name"
                  className="h-9 w-48 rounded-lg border border-line bg-panel/70 px-2.5 text-[13px] focus:border-amber" />
                <span className="num text-[12px] text-dim">{short(w.addr)}</span>
                <span className="ml-auto flex gap-3 text-[12px]">
                  {w.addr === active ? <span className="text-up">active</span> : <button className="text-mute underline" onClick={() => setActive(w.addr)}>make active</button>}
                  <button className="text-mute underline" onClick={() => unwatch(w.addr)}>remove</button>
                </span>
              </li>
            ))}
          </ul>
          <Link href="/portfolio" className="mt-2 inline-block text-[13px] text-amber underline underline-offset-2">+ Watch another wallet</Link>
        </Card>

        <Card title="Default exit rule" sub="Used for any game position without a rule of its own.">
          <RuleChips value={def} onPick={setDefaultRule} size="md" />
          <Link href="/rules" className="mt-2 inline-block text-[12px] text-mute underline">Per-position rules</Link>
        </Card>

        <Card title="Phone alerts, even with Sideline closed" sub="A server keeper checks your live positions every minute against your exit rules and pushes to this device when one fires. Tap the alert to exit.">
          <PhoneAlerts />
        </Card>

        <Card title="In-app alerts" sub="Notifications while Sideline is open in a tab.">
          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            <span>Browser permission: <b className={perm === "granted" ? "text-up" : "text-mute"}>{perm}</b></span>
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-amber" checked={prefs.notify} disabled={perm !== "granted"} onChange={(e) => setPrefs({ notify: e.target.checked })} /> Notify me</label>
            {perm !== "granted" && <Link href="/alerts" className="text-amber underline">Turn on</Link>}
          </div>
          <div className="mt-3 flex items-center gap-3 text-[13px]">
            <label htmlFor="sw">Swing alert when one play moves my side</label>
            <input id="sw" type="range" min={3} max={25} value={prefs.swingCents} onChange={(e) => setPrefs({ swingCents: Number(e.target.value) })} className="accent-amber" />
            <span className="num w-10 font-bold">{prefs.swingCents}¢</span>
          </div>
        </Card>

        <Card title="Leagues you follow" sub="Today shows these first. Leave empty to see every league.">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(LEAGUE_NAME).map(([k, n]) => {
              const on = prefs.leagues.includes(k);
              return <button key={k} aria-pressed={on} onClick={() => setPrefs({ leagues: on ? prefs.leagues.filter((x) => x !== k) : [...prefs.leagues, k] })} className={`press rounded-lg border px-2.5 py-1.5 text-[12px] ${on ? "border-amber bg-amber/10 text-amber" : "border-line text-mute hover:text-ink"}`}>{n}</button>;
            })}
          </div>
        </Card>

        <Card title="Your data" sub="Download a copy or start over.">
          <div className="flex gap-3">
            <button onClick={download} className="press rounded-lg border border-line px-3 py-2 text-[13px] text-mute hover:text-ink">Export settings</button>
            <button onClick={() => { if (confirm("Remove every wallet, rule and alert from this browser?")) resetAll(); }} className="press rounded-lg border border-down/40 px-3 py-2 text-[13px] text-down">Reset everything</button>
          </div>
        </Card>
      </div>
    </>
  );
}

function Card({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="glass-card rounded-2xl p-5">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <p className="mb-3 mt-0.5 text-[13px] text-mute">{sub}</p>
      {children}
    </section>
  );
}
