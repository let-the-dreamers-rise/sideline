// Share card: one swing of one game, drawn as a 1200x630 image for link previews (X, Telegram, Discord).
import { ImageResponse } from "next/og";
import { buildGame } from "@/lib/game";
import { priceAt } from "@/lib/poly";
import { cents, usd, LEAGUE_NAME } from "@/lib/fmt";

export const runtime = "nodejs";
export const maxDuration = 30;

function periodName(league: string, n: number) {
  if (["epl", "lal", "ucl", "sea", "bun", "fl1", "mls"].includes(league)) return n === 1 ? "1H" : n === 2 ? "2H" : `P${n}`;
  if (league === "nhl") return `P${n}`;
  if (league === "mlb") return `Inn ${n}`;
  return n > 4 ? "OT" : `Q${n}`;
}

const BG = "#0b0d10", PANEL = "#12161b", LINE = "#232a33", INK = "#e8ecf1", MUTE = "#8a96a3", AMBER = "#ffb547", UP = "#3ddc97", DOWN = "#ff5d6c";

function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 30, height: 30, borderRadius: 8, background: AMBER, display: "flex" }} />
      <div style={{ fontSize: 28, fontWeight: 700, color: INK, letterSpacing: -0.5 }}>Sideline</div>
    </div>
  );
}

function plain(title: string, sub: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: BG, padding: 64, color: INK }}>
        <Brand />
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.05 }}>{title}</div>
          <div style={{ fontSize: 30, color: MUTE }}>{sub}</div>
        </div>
        <div style={{ fontSize: 22, color: MUTE }}>Game-day mode for prediction markets on Solana</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "cache-control": "public, max-age=300" } }
  );
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") ?? "";
  const t = Number(q.get("t") ?? NaN);
  const pick = Math.max(0, Number(q.get("pick") ?? 0) || 0);
  const stake = Math.min(1e6, Math.max(1, Number(q.get("stake") ?? 100) || 100));
  if (!id) return plain("Every play. Your money. Why.", "Your prediction market positions, synced to the live game.");

  let ctx;
  try { ctx = await buildGame(id); } catch { return plain("Every play. Your money. Why.", "Your prediction market positions, synced to the live game."); }

  const outs = ctx.outcomes.filter((o) => o.series.length > 0);
  const o = outs[pick] ?? outs[0];
  const g = ctx.game;
  const title = g ? `${g.away.abbr} at ${g.home.abbr}` : ctx.title;
  if (!o) return plain(ctx.title, "Live game-day screen for your positions.");

  const swings = o.swings;
  const sw = Number.isFinite(t) ? [...swings].reverse().find((s) => s.play.t <= t + 1) : [...swings].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
  const kickPx = priceAt(o.series, ctx.beginAt || o.series[0].t) ?? o.series[0].p ?? 0.5;
  const contracts = stake / Math.max(0.01, kickPx);
  if (!sw) return plain(ctx.title, `${o.label} · ${LEAGUE_NAME[ctx.league] ?? ctx.league.toUpperCase()}`);

  const money = sw.delta * contracts;
  const up = money >= 0;
  const col = up ? UP : DOWN;
  const playText = sw.play.text.length > 120 ? sw.play.text.slice(0, 117) + "…" : sw.play.text;

  // sparkline over the whole game, swing marked
  const W = 1030, H = 120;
  const s = o.series;
  const t0 = s[0].t, t1 = s[s.length - 1].t;
  const step = Math.max(1, Math.floor(s.length / 220));
  const pts = s.filter((_, i) => i % step === 0 || i === s.length - 1);
  const lo = Math.min(...pts.map((p) => p.p)), hi = Math.max(...pts.map((p) => p.p));
  const x = (tt: number) => ((tt - t0) / Math.max(1, t1 - t0)) * W;
  const y = (p: number) => H - 8 - ((p - lo) / Math.max(0.01, hi - lo)) * (H - 16);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.p).toFixed(1)}`).join(" ");
  const sx = x(sw.play.t);

  const finished = g?.status === "post";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BG, padding: "48px 64px", color: INK }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Brand />
          <div style={{ display: "flex", fontSize: 24, color: MUTE }}>{`${LEAGUE_NAME[ctx.league] ?? ctx.league.toUpperCase()} · ${periodName(ctx.league, sw.play.period)} ${sw.play.clock} · ${sw.play.awayScore}–${sw.play.homeScore}`}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 34, gap: 32 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 10 }}>
            <div style={{ fontSize: 22, color: MUTE, textTransform: "uppercase", letterSpacing: 2 }}>{title}</div>
            <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1, lineHeight: 1.05 }}>{sw.play.type || "Play"}</div>
            <div style={{ fontSize: 24, color: "#c3cbd4", lineHeight: 1.3 }}>{playText}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ fontSize: 108, fontWeight: 800, color: col, letterSpacing: -3, lineHeight: 1 }}>{usd(money, true)}</div>
            <div style={{ fontSize: 22, color: MUTE, marginTop: 8 }}>{`on ${usd(stake)} of ${o.label} at kickoff`}</div>
            <div style={{ fontSize: 22, color: INK, marginTop: 4 }}>{`${cents(sw.before)} → ${cents(sw.after)}`}</div>
          </div>
        </div>
        <div style={{ display: "flex", marginTop: "auto", background: PANEL, border: `1px solid ${LINE}`, borderRadius: 16, padding: "14px 20px", position: "relative" }}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <rect x={Math.max(0, sx - 3)} y={0} width={6} height={H} fill={col} opacity={0.35} />
            <path d={d} stroke={AMBER} strokeWidth={3} fill="none" />
            <circle cx={sx} cy={y(sw.after)} r={7} fill={col} />
          </svg>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 20, color: MUTE }}>
          <div style={{ display: "flex" }}>Real Jupiter prediction market prices, lined up with the play that moved them</div>
          <div style={{ display: "flex", color: AMBER }}>Replay it →</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "cache-control": finished ? "public, max-age=86400, s-maxage=31536000, immutable" : "public, max-age=60" } }
  );
}
