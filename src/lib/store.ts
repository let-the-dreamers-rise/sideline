"use client";
// Local-first app state: the wallets you watch, your exit rules per position, your alert inbox and preferences.
// Lives in this browser (no account, no server copy). Every page reads it through useStore, so a change in
// one tab or page shows up everywhere at once.
import { useSyncExternalStore } from "react";
import { decodeRule, encodeRule, type ExitRule } from "./rules";

export interface Watched { addr: string; label: string; addedAt: number }
export interface PosRule { rule: string; label: string; eventId: string; eventTitle: string; side: "YES" | "NO"; paused?: boolean; updatedAt: number }
export type AlertKind = "rule" | "swing" | "exit" | "info";
export interface Alert { id: string; t: number; kind: AlertKind; title: string; body: string; eventId?: string; positionPubkey?: string; owner?: string; sig?: string; usd?: number; read?: boolean }
export interface Prefs { notify: boolean; swingCents: number; leagues: string[] }
export interface State { v: 1; wallets: Watched[]; active: string | null; defaultRule: string; rules: Record<string, PosRule>; alerts: Alert[]; prefs: Prefs }

const KEY = "sideline-app-v1";
const EMPTY: State = { v: 1, wallets: [], active: null, defaultRule: "drop:12", rules: {}, alerts: [], prefs: { notify: false, swingCents: 8, leagues: [] } };

let state: State = EMPTY;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...EMPTY, ...JSON.parse(raw), prefs: { ...EMPTY.prefs, ...JSON.parse(raw).prefs } };
    else {
      const old = localStorage.getItem("sideline-rule"); // carry over the rule picked before the app had pages
      if (old) state = { ...state, defaultRule: old };
    }
  } catch { /* private mode or bad JSON: start empty */ }
  window.addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) { try { state = JSON.parse(e.newValue); subs.forEach((f) => f()); } catch { /* ignore */ } } });
}

function set(fn: (s: State) => State) {
  load();
  state = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota or private mode */ }
  subs.forEach((f) => f());
  // phone alerts on: the server keeper gets the new wallet/rules (debounced, no-op when off)
  const key = JSON.stringify([state.active, state.defaultRule, state.rules]);
  if (key !== lastSync) { lastSync = key; clearTimeout(syncT); syncT = setTimeout(() => { import("./phone").then((m) => m.syncPhone()).catch(() => {}); }, 1200); }
}
let lastSync = "", syncT: ReturnType<typeof setTimeout> | undefined;

export function getState(): State { load(); return state; }
const subscribe = (f: () => void) => { load(); subs.add(f); return () => { subs.delete(f); }; };
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(getState()), () => sel(EMPTY));
}

// ---------- wallets ----------
export function watch(addr: string, label?: string) {
  set((s) => {
    const has = s.wallets.some((w) => w.addr === addr);
    return { ...s, active: addr, wallets: has ? s.wallets : [...s.wallets, { addr, label: label ?? `Wallet ${s.wallets.length + 1}`, addedAt: Date.now() }] };
  });
}
export const setActive = (addr: string | null) => set((s) => ({ ...s, active: addr }));
export const renameWallet = (addr: string, label: string) => set((s) => ({ ...s, wallets: s.wallets.map((w) => (w.addr === addr ? { ...w, label } : w)) }));
export const unwatch = (addr: string) => set((s) => {
  const wallets = s.wallets.filter((w) => w.addr !== addr);
  return { ...s, wallets, active: s.active === addr ? wallets[0]?.addr ?? null : s.active };
});

// ---------- rules ----------
/** The rule that applies to a position: its own, else the default. null = off or paused. */
export function ruleFor(s: State, pubkey?: string): ExitRule | null {
  const own = pubkey ? s.rules[pubkey] : undefined;
  if (own?.paused) return null;
  const code = own?.rule ?? s.defaultRule;
  return code === "off" ? null : decodeRule(code);
}
export function setRule(pubkey: string, rule: ExitRule | null, meta: Omit<PosRule, "rule" | "updatedAt">) {
  set((s) => ({ ...s, rules: { ...s.rules, [pubkey]: { ...meta, rule: rule ? encodeRule(rule) : "off", updatedAt: Date.now() } } }));
}
export const clearRule = (pubkey: string) => set((s) => { const r = { ...s.rules }; delete r[pubkey]; return { ...s, rules: r }; });
export const pauseRule = (pubkey: string, paused: boolean) => set((s) => (s.rules[pubkey] ? { ...s, rules: { ...s.rules, [pubkey]: { ...s.rules[pubkey], paused } } } : s));
export const setDefaultRule = (rule: ExitRule | null) => set((s) => ({ ...s, defaultRule: rule ? encodeRule(rule) : "off" }));

// ---------- alerts ----------
/** Adds an alert once (same id twice is ignored) and, if allowed, shows a system notification. */
export function pushAlert(a: Omit<Alert, "read">, notify = true) {
  const s = getState();
  if (s.alerts.some((x) => x.id === a.id)) return false;
  set((st) => ({ ...st, alerts: [{ ...a, read: false }, ...st.alerts].slice(0, 300) }));
  if (notify && s.prefs.notify && typeof Notification !== "undefined" && Notification.permission === "granted") {
    try { new Notification(a.title, { body: a.body, icon: "/icon.svg", tag: a.id }); } catch { /* ignore */ }
  }
  return true;
}
export const markRead = (id?: string) => set((s) => ({ ...s, alerts: s.alerts.map((a) => (!id || a.id === id ? { ...a, read: true } : a)) }));
export const clearAlerts = () => set((s) => ({ ...s, alerts: [] }));

// ---------- prefs ----------
export const setPrefs = (p: Partial<Prefs>) => set((s) => ({ ...s, prefs: { ...s.prefs, ...p } }));
export const resetAll = () => set(() => EMPTY);
export const exportState = () => JSON.stringify(getState(), null, 2);
