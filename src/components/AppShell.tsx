"use client";
// The app frame: sidebar on desktop, top bar + bottom tabs on phones. Holds the wallet switcher,
// the unread-alert badge, and keeps a connected wallet on the watch list.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import Floodlight from "./Floodlight";
import { PhoneAlertsSync } from "./PhoneAlerts";
import { setActive, useStore, watch } from "@/lib/store";
import { short } from "@/lib/fmt";

type Item = { href: string; label: string; icon: keyof typeof ICONS; match: (p: string) => boolean; badge?: boolean };

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const active = useStore((s) => s.active);
  const wallets = useStore((s) => s.wallets);
  const alerts = useStore((s) => s.alerts);
  const unread = alerts.filter((a) => !a.read).length;
  const { publicKey } = useWallet();
  const [more, setMore] = useState(false);
  const [switcher, setSwitcher] = useState(false);

  // a wallet you connect is a wallet you want to watch
  const seen = useRef<string | null>(null);
  useEffect(() => {
    const a = publicKey?.toBase58();
    if (a && seen.current !== a) { seen.current = a; watch(a, "My wallet"); }
  }, [publicKey]);
  useEffect(() => { setMore(false); setSwitcher(false); }, [path]);

  const portfolio = active ? `/w/${active}` : "/portfolio";
  const items: Item[] = [
    { href: "/app", label: "Today", icon: "today", match: (p) => p === "/app" || p.startsWith("/g/") },
    { href: portfolio, label: "Portfolio", icon: "wallet", match: (p) => p.startsWith("/w/") || p === "/portfolio" },
    { href: "/alerts", label: "Alerts", icon: "bell", match: (p) => p === "/alerts", badge: true },
    { href: "/rules", label: "Exit rules", icon: "shield", match: (p) => p === "/rules" },
    { href: "/history", label: "History", icon: "clock", match: (p) => p === "/history" },
    { href: "/backtest", label: "Backtest lab", icon: "flask", match: (p) => p === "/backtest" },
    { href: "/settings", label: "Settings", icon: "gear", match: (p) => p === "/settings" },
  ];
  const activeLabel = wallets.find((w) => w.addr === active)?.label;

  const Switcher = ({ up }: { up?: boolean }) => (
    <div className="relative">
      <button onClick={() => setSwitcher((v) => !v)} className="press flex w-full items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-left hover:border-amber/40" aria-haspopup="menu" aria-expanded={switcher}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${active ? "bg-up" : "bg-dim"}`} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold">{activeLabel ?? "No wallet yet"}</span>
          <span className="block truncate text-[11px] text-dim num">{active ? short(active) : "connect or paste one"}</span>
        </span>
        <Icon name="chev" className={`h-3.5 w-3.5 text-dim transition ${switcher ? "rotate-180" : ""}`} />
      </button>
      {switcher && (
        <div role="menu" className={`rise absolute left-0 right-0 z-50 rounded-xl border border-line bg-[#0f1318]/95 p-1.5 shadow-2xl backdrop-blur-xl ${up ? "bottom-full mb-2" : "top-full mt-2"}`}>
          {wallets.map((w) => (
            <Link key={w.addr} role="menuitem" href={`/w/${w.addr}`} onClick={() => setActive(w.addr)} className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] hover:bg-white/[0.05] ${w.addr === active ? "text-amber" : ""}`}>
              <span className="truncate">{w.label}</span><span className="num text-[11px] text-dim">{short(w.addr)}</span>
            </Link>
          ))}
          <Link role="menuitem" href="/portfolio" className="mt-1 block rounded-lg px-2.5 py-2 text-[13px] text-mute hover:bg-white/[0.05] hover:text-ink">+ Watch another wallet</Link>
          <Link role="menuitem" href="/settings" className="block rounded-lg px-2.5 py-2 text-[13px] text-mute hover:bg-white/[0.05] hover:text-ink">Manage wallets</Link>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen">
      <PhoneAlertsSync />
      <style>{".side-wallet .wallet-adapter-dropdown{width:100%}.side-wallet .wallet-adapter-button{width:100%;justify-content:center}"}</style>
      <div aria-hidden className="app-atmo pointer-events-none fixed inset-x-0 top-0 -z-10 h-[90vh] overflow-hidden">
        <div className="beam beam-l" /><div className="beam beam-r" />
        <div className="field absolute inset-0"><Floodlight intensity={0.36} focus={[0.72, 0.16]} /></div>
        <div className="absolute inset-0 bg-[linear-gradient(transparent_40%,var(--color-bg)_95%)]" />
      </div>

      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-white/[0.06] bg-[#0b0e12]/80 px-3 pb-4 pt-5 backdrop-blur-xl lg:flex">
        <Link href="/" className="press mb-6 flex items-center gap-2.5 px-2">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <span className="text-[18px] font-bold tracking-tight">Sideline</span>
        </Link>
        <nav className="flex flex-col gap-0.5" aria-label="App">
          {items.map((it) => {
            const on = it.match(path);
            return (
              <Link key={it.label} href={it.href} aria-current={on ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition ${on ? "bg-white/[0.06] text-ink" : "text-mute hover:bg-white/[0.03] hover:text-ink"}`}>
                {on && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-amber" />}
                <Icon name={it.icon} className={`h-[18px] w-[18px] ${on ? "text-amber" : "text-dim group-hover:text-mute"}`} />
                <span className="flex-1">{it.label}</span>
                {it.badge && unread > 0 && <span className="num rounded-full bg-down px-1.5 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-2.5">
          <Switcher up />
          <div className="side-wallet"><WalletMultiButton /></div>
          <div className="flex justify-between px-1 text-[11px] text-dim">
            <Link href="/about" className="hover:text-mute">How it works</Link>
            <a href="https://github.com/let-the-dreamers-rise/sideline" target="_blank" rel="noreferrer" className="hover:text-mute">GitHub</a>
          </div>
        </div>
      </aside>

      {/* phone top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-[#0b0e12]/85 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <Link href="/" className="flex items-center gap-2"><img src="/icon.svg" alt="" className="h-7 w-7" /><span className="font-bold">Sideline</span></Link>
        <div className="w-44"><Switcher /></div>
      </header>

      <main className="px-4 pb-28 pt-5 sm:px-6 lg:ml-[248px] lg:px-10 lg:pb-16 lg:pt-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* phone bottom tabs */}
      <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/[0.07] bg-[#0b0e12]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {items.slice(0, 4).map((it) => {
          const on = it.match(path);
          return (
            <Link key={it.label} href={it.href} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium ${on ? "text-amber" : "text-mute"}`}>
              <Icon name={it.icon} className="h-5 w-5" />{it.label === "Exit rules" ? "Rules" : it.label}
              {it.badge && unread > 0 && <span className="num absolute right-[22%] top-1 rounded-full bg-down px-1 text-[9px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
            </Link>
          );
        })}
        <button onClick={() => setMore((v) => !v)} className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium ${more || items.slice(4).some((i) => i.match(path)) ? "text-amber" : "text-mute"}`} aria-expanded={more}>
          <Icon name="more" className="h-5 w-5" />More
        </button>
      </nav>
      {more && (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setMore(false)}>
          <div className="rise absolute inset-x-3 bottom-[72px] rounded-2xl border border-line bg-[#0f1318] p-2" onClick={(e) => e.stopPropagation()}>
            {items.slice(4).map((it) => (
              <Link key={it.label} href={it.href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] hover:bg-white/[0.04]"><Icon name={it.icon} className="h-5 w-5 text-dim" />{it.label}</Link>
            ))}
            <Link href="/about" className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] hover:bg-white/[0.04]"><Icon name="info" className="h-5 w-5 text-dim" />How it works</Link>
            <div className="side-wallet mt-1 px-1 pb-1"><WalletMultiButton /></div>
          </div>
        </div>
      )}
    </div>
  );
}

const ICONS = {
  today: "M3 12h3l3-8 4 16 3-8h5",
  wallet: "M3 7a2 2 0 0 1 2-2h13v4M3 7v10a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Zm14 6h.01",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4a2 2 0 0 0 4 0",
  shield: "M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4",
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  flask: "M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  chev: "m6 9 6 6 6-6",
  info: "M12 16v-4m0-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
};
export function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}
