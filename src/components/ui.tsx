"use client";
import Link from "next/link";
import { RULE_PRESETS, encodeRule, describe, type ExitRule } from "@/lib/rules";

export function PageHeader({ kicker, title, sub, right }: { kicker?: string; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber">{kicker}</div>}
        <h1 className="display mt-1 text-3xl sm:text-4xl">{title}</h1>
        {sub && <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-mute">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-3">{right}</div>}
    </header>
  );
}

export function Stat({ label, v, tone, hint }: { label: string; v: string; tone?: "up" | "down"; hint?: string }) {
  return (
    <div className="glass-card rounded-2xl px-4 py-3">
      <div className="text-[11px] uppercase tracking-wider text-mute">{label}</div>
      <div className={`num mt-0.5 text-xl font-bold ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : ""}`}>{v}</div>
      {hint && <div className="mt-0.5 text-[11px] text-dim">{hint}</div>}
    </div>
  );
}

export function Empty({ title, body, cta }: { title: string; body: React.ReactNode; cta?: { href: string; label: string } }) {
  return (
    <div className="glass-card rounded-2xl p-8 text-center">
      <div className="display text-2xl">{title}</div>
      <div className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-mute">{body}</div>
      {cta && <Link href={cta.href} className="press mt-5 inline-block rounded-xl bg-gradient-to-b from-[#ffc56b] to-[#ffad33] px-5 py-2.5 text-sm font-bold text-bg">{cta.label}</Link>}
    </div>
  );
}

/** Preset chips for picking an exit rule. `value` is the encoded rule or "off". */
export function RuleChips({ value, onPick, allowOff = true, size = "sm" }: { value: string; onPick: (r: ExitRule | null) => void; allowOff?: boolean; size?: "sm" | "md" }) {
  const pad = size === "md" ? "px-2.5 py-1.5 text-[12px]" : "px-1.5 py-1 text-[11px]";
  return (
    <div className="flex flex-wrap gap-1">
      {RULE_PRESETS.map((p) => p.values.map((v) => {
        const r: ExitRule = { kind: p.kind, value: v };
        const on = value === encodeRule(r);
        const txt = p.kind === "floor" ? `< ${Math.round(v * 100)}¢` : p.kind === "lock" ? `≥ ${Math.round(v * 100)}¢` : `−${Math.round(v * 100)}¢ play`;
        return <button key={encodeRule(r)} onClick={() => onPick(r)} title={describe(r)} aria-pressed={on} className={`press rounded-md border num ${pad} ${on ? "border-amber bg-amber/10 text-amber" : "border-line text-mute hover:text-ink"}`}>{txt}</button>;
      }))}
      {allowOff && <button onClick={() => onPick(null)} aria-pressed={value === "off"} className={`press rounded-md border ${pad} ${value === "off" ? "border-amber bg-amber/10 text-amber" : "border-line text-dim hover:text-ink"}`}>off</button>}
    </div>
  );
}

export const RULE_KIND_NAME = { floor: "Stop-loss", drop: "Bail-out", lock: "Take-profit" } as const;

export function timeAgo(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
