"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { LEAGUE_NAME, cents, kickoff, short, usd } from "@/lib/fmt";
import GameBoard from "@/components/GameBoard";
import { setPrefs, useStore } from "@/lib/store";

type SlateGame = { eventId: string; title: string; league: string; beginAt: number; isLive: boolean; volumeUsd: number; outcomes: { label: string; price?: number; logo?: string }[] };
type Replay = { eventId: string; title: string; league: string; volume: number; date: string };

export default function Home() {
  const router = useRouter();
  const active = useStore((s) => s.active);
  const activeLabel = useStore((s) => s.wallets.find((w) => w.addr === s.active)?.label);
  const follow = useStore((s) => s.prefs.leagues);
  const [league, setLeague] = useState<string>("all");
  const [q, setQ] = useState("");
  const [addr, setAddr] = useState("");
  const [slate, setSlate] = useState<{ live: SlateGame[]; upcoming: SlateGame[] } | null>(null);
  const [replays, setReplays] = useState<Replay[]>([]);
  const [hero, setHero] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/slate").then((r) => r.json()).then(setSlate).catch(() => setSlate({ live: [], upcoming: [] }));
    fetch("/api/replays").then((r) => r.json()).then((j) => { setReplays(j.games ?? []); }).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (hero) return;
    const live = slate?.live?.find((g) => ["nfl", "nba", "epl", "cfb", "nhl", "lal", "ucl"].includes(g.league));
    if (live) setHero(live.eventId);
    else if (replays.length) setHero((replays.find((r) => r.league === "nfl") ?? replays[0]).eventId);
  }, [slate, replays, hero]);
  const leagues = [...new Set([...(slate?.live ?? []), ...(slate?.upcoming ?? [])].map((g) => g.league))].sort((a, b) => Number(follow.includes(b)) - Number(follow.includes(a)));
  const keep = (g: { league: string; title: string }) => (league === "all" ? !follow.length || follow.includes(g.league) : g.league === league) && (!q || g.title.toLowerCase().includes(q.toLowerCase()));
  const live = (slate?.live ?? []).filter(keep);
  const upcoming = (slate?.upcoming ?? []).filter(keep);

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber">Today · {new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</div>
          <h1 className="display mt-1 text-3xl sm:text-4xl">{slate?.live?.length ? `${slate.live.length} games live on Jupiter` : "Game day"}</h1>
          <p className="mt-2 max-w-2xl text-[14px] text-mute">Every play lined up with the price move it caused. Pick a game, or open your portfolio to watch the games you hold.</p>
        </div>
        {active ? (
          <Link href={`/w/${active}`} className="glass-card spot press flex items-center gap-3 rounded-2xl px-4 py-3 hover:border-amber/50">
            <span className="h-2 w-2 rounded-full bg-up" />
            <span><span className="block text-[11px] uppercase tracking-wider text-mute">Your portfolio</span><span className="block font-semibold">{activeLabel ?? short(active)}</span></span>
            <span className="text-amber">→</span>
          </Link>
        ) : (
          <form className="flex w-full max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); if (addr.trim()) router.push(`/w/${addr.trim()}`); }}>
            <input value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Paste a Solana wallet to watch" aria-label="Solana wallet address"
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-panel/80 px-3.5 text-[14px] placeholder:text-dim focus:border-amber" />
            <button className="press h-11 rounded-xl bg-gradient-to-b from-[#ffc56b] to-[#ffad33] px-4 text-sm font-bold text-bg">Watch</button>
          </form>
        )}
      </section>
      {!active && (
        <div className="mt-3 flex items-center gap-3 text-[13px] text-mute">
          <span>or</span><WalletMultiButton />
          <Link href="/w/demo" className="underline decoration-dim underline-offset-4 hover:text-ink">follow a live wallet</Link>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams" aria-label="Search teams" className="h-9 w-44 rounded-lg border border-line bg-panel/70 px-3 text-[13px] placeholder:text-dim focus:border-amber" />
        {["all", ...leagues].map((l) => (
          <button key={l} onClick={() => setLeague(l)} aria-pressed={league === l} className={`press h-9 rounded-lg border px-3 text-[13px] ${league === l ? "border-amber bg-amber/10 text-amber" : "border-line text-mute hover:text-ink"}`}>
            {l === "all" ? (follow.length ? "My leagues" : "All") : LEAGUE_NAME[l] ?? l.toUpperCase()}
          </button>
        ))}
        {league !== "all" && (
          <button onClick={() => setPrefs({ leagues: follow.includes(league) ? follow.filter((x) => x !== league) : [...follow, league] })} className="text-[12px] text-dim underline underline-offset-4 hover:text-mute">
            {follow.includes(league) ? "unfollow" : "follow"} {LEAGUE_NAME[league] ?? league}
          </button>
        )}
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="display text-2xl">{live.length ? "Live right now" : "Watch a real game replay"}</h2>
          <span className="text-[12px] text-dim">real prices · real plays · nothing simulated</span>
        </div>
        {hero ? <GameBoard eventId={hero} /> : <div className="skeleton h-80 rounded-2xl border border-line" />}
      </section>

      {!!live.length && (
        <Strip title="Live on Jupiter" games={live} onPick={setHero} live />
      )}

      {replays.length > 0 && (
        <section className="mt-12">
          <h2 className="display text-xl">Replay last week&apos;s biggest games</h2>
          <p className="mt-1 text-sm text-mute">Pick a side, press play, and watch what each play would have done to your money.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {replays.map((r) => (
              <Link key={r.eventId} href={`/g/${r.eventId}`} className="group glass-card spot press rounded-2xl p-4 hover:border-amber/50">
                <div className="text-[11px] uppercase tracking-wider text-mute">{LEAGUE_NAME[r.league] ?? r.league} · {r.date}</div>
                <div className="mt-1 font-semibold group-hover:text-amber">{r.title}</div>
                <div className="mt-2 text-[12px] text-dim num">{usd(r.volume)} traded</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!!upcoming.length && <Strip title="Coming up" games={upcoming} />}
      {slate && !live.length && !upcoming.length && (league !== "all" || q) && <p className="mt-10 text-mute">No games match this filter right now.</p>}

    </>
  );
}

function Strip({ title, games, onPick, live }: { title: string; games: SlateGame[]; onPick?: (id: string) => void; live?: boolean }) {
  return (
    <section className="mt-12">
      <h2 className="display text-xl">{title}</h2>
      <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {games.map((g) => {
          const inner = (
            <>
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-mute">
                <span>{LEAGUE_NAME[g.league] ?? g.league}</span>
                {live ? <span className="flex items-center gap-1 text-down"><span className="live-dot h-1.5 w-1.5 rounded-full bg-down" />live</span> : <span>{kickoff(g.beginAt)}</span>}
              </div>
              <div className="mt-1.5 line-clamp-1 font-semibold">{g.title}</div>
              <div className="mt-2 flex gap-2">
                {g.outcomes.slice(0, 3).map((o) => (
                  <span key={o.label} className="rounded-md bg-panel2 px-2 py-1 text-[12px] num"><span className="text-mute">{o.label.split(" ").at(-1)}</span> {cents(o.price)}</span>
                ))}
              </div>
            </>
          );
          return onPick ? (
            <button key={g.eventId} onClick={() => { onPick(g.eventId); window.scrollTo({ top: 260, behavior: "smooth" }); }} className="glass-card spot press w-64 shrink-0 rounded-2xl p-3 text-left hover:border-amber/50">{inner}</button>
          ) : (
            <Link key={g.eventId} href={`/g/${g.eventId}`} className="glass-card spot press w-64 shrink-0 rounded-2xl p-3 hover:border-amber/50">{inner}</Link>
          );
        })}
      </div>
    </section>
  );
}

