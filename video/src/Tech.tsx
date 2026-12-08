import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, F, EASE_MOVE, clamp, tw } from './theme';
import { Caption, CapScrim, Logo, Stage } from './common';
import VO from './vo-tech.json';
import { GAME, GOALS, fmtC, priceAt, stepD } from './data';

// Technical walkthrough (submission slot 2, ≤5 min). Same skin as the pitch; every value on screen is real:
// code is quoted from the repo, JSON and bytes come from mainnet reads on 2026-12-02.

// ---------- tiny syntax highlighter (TS/JSON) ----------
const KW = /^(const|let|for|if|return|await|async|export|function|continue|break|new|import|from|of|true|false|null)$/;
function tokens(line: string) {
  const out: { t: string; c: string }[] = [];
  const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`[^`]*`|'[^']*')|(\b\d[\d_.]*\b)|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m[1]) out.push({ t: m[1], c: C.dim });
    else if (m[2]) out.push({ t: m[2], c: '#9fe0c0' });
    else if (m[3]) out.push({ t: m[3], c: C.amber });
    else if (m[4]) out.push({ t: m[4], c: KW.test(m[4]) ? C.sky : C.ink });
    else out.push({ t: m[0], c: C.mute });
  }
  return out;
}

const Code: React.FC<{ title: string; lines: string[]; hi?: { from: number; lines: number[] }[]; size?: number; w: number; at?: number }> = ({ title, lines, hi = [], size = 25, w, at = 0 }) => {
  const f = useCurrentFrame();
  const a = tw(f, at, at + 18);
  const lit = (i: number) => hi.reduce((v, h) => (h.lines.includes(i) ? Math.max(v, tw(f, h.from, h.from + 12)) : v), 0);
  const anyLit = hi.some((h) => f >= h.from);
  return (
    <div style={{ width: w, borderRadius: 18, border: `1px solid ${C.line}`, background: C.panel, opacity: a, transform: `translateY(${(1 - a) * 24}px)`, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,.45)' }}>
      <div style={{ padding: '14px 22px', borderBottom: `1px solid ${C.line}`, fontFamily: F.mono, fontSize: 20, color: C.mute, display: 'flex', gap: 10, alignItems: 'center' }}>
        <span style={{ width: 11, height: 11, borderRadius: 6, background: C.line }} /><span style={{ width: 11, height: 11, borderRadius: 6, background: C.line }} /><span style={{ width: 11, height: 11, borderRadius: 6, background: C.line, marginRight: 8 }} />{title}
      </div>
      <div style={{ padding: '18px 0' }}>
        {lines.map((l, i) => {
          const L = lit(i);
          return (
            <div key={i} style={{ display: 'flex', fontFamily: F.mono, fontSize: size, lineHeight: 1.5, whiteSpace: 'pre', padding: '0 22px', background: `rgba(255,181,71,${0.1 * L})`, borderLeft: `4px solid rgba(255,181,71,${L})`, opacity: anyLit ? 0.42 + 0.58 * Math.max(L, hi.some((h) => h.lines.includes(i)) ? L : 0) : 1 }}>
              <span style={{ width: 44, color: C.dim, flexShrink: 0 }}>{i + 1}</span>
              <span>{tokens(l).map((k, j) => <span key={j} style={{ color: k.c }}>{k.t}</span>)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Kicker: React.FC<{ n: string; text: string }> = ({ n, text }) => {
  const f = useCurrentFrame();
  const a = tw(f, 0, 16);
  return (
    <div style={{ position: 'absolute', left: 110, top: 70, opacity: a, transform: `translateX(${(1 - a) * -20}px)`, display: 'flex', alignItems: 'baseline', gap: 22 }}>
      <span style={{ fontFamily: F.mono, fontSize: 28, color: C.amber, letterSpacing: '0.1em' }}>{n}</span>
      <span style={{ fontFamily: F.serif, fontSize: 64, color: C.ink, letterSpacing: '-0.01em' }}>{text}</span>
    </div>
  );
};

const fade = (f: number, dur: number) => interpolate(f, [0, 10, dur - 12, dur], [0, 1, 1, 0], clamp);

// ---------- S1 title ----------
const Title: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: fade(f, dur) }}>
      <Logo size={120} draw={tw(f, 0, 30)} />
      <div style={{ fontFamily: F.serif, fontSize: 120, color: C.ink, marginTop: 30, opacity: tw(f, 10, 28) }}>How Sideline <i style={{ color: C.amber }}>works</i></div>
      <div style={{ fontFamily: F.mono, fontSize: 30, color: C.mute, letterSpacing: '0.12em', marginTop: 24, opacity: tw(f, 24, 40), textTransform: 'uppercase' }}>technical walkthrough · Next.js · Jupiter · Solana RPC</div>
    </AbsoluteFill>
  );
};

// ---------- S2 architecture ----------
const Box: React.FC<{ x: number; y: number; w: number; h: number; title: string; lines?: string[]; at: number; tone?: string }> = ({ x, y, w, h, title, lines = [], at, tone = C.line }) => {
  const f = useCurrentFrame();
  const a = tw(f, at, at + 16);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 16, border: `1.5px solid ${tone}`, background: C.panel, padding: '18px 22px', opacity: a, transform: `scale(${0.94 + 0.06 * a})` }}>
      <div style={{ fontFamily: F.sans, fontWeight: 600, fontSize: 30, color: C.ink }}>{title}</div>
      {lines.map((l) => <div key={l} style={{ fontFamily: F.mono, fontSize: 21, color: C.mute, marginTop: 8 }}>{l}</div>)}
    </div>
  );
};
const Edge: React.FC<{ d: string; at: number; color?: string; label?: string; lx?: number; ly?: number }> = ({ d, at, color = C.dim, label, lx = 0, ly = 0 }) => {
  const f = useCurrentFrame();
  const p = tw(f, at, at + 20, EASE_MOVE);
  return (
    <>
      <path d={d} fill="none" stroke={color} strokeWidth={2.5} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} markerEnd={p > 0.95 ? 'url(#arr)' : undefined} />
      {label && <text x={lx} y={ly} fill={C.mute} fontFamily="JetBrains Mono" fontSize={19} opacity={tw(f, at + 12, at + 24)}>{label}</text>}
    </>
  );
};
const Arch: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const SRC = [
    ['Jupiter Prediction API', 'positions · prices · exit orders', C.amber],
    ['Polymarket CLOB', 'minute price history', C.line],
    ['Kalshi public API', 'same game, second price', C.line],
    ['ESPN', 'play-by-play wallclocks · win prob', C.line],
    ['Solana mainnet RPC', 'programSubscribe (websocket)', C.up],
  ] as const;
  return (
    <AbsoluteFill style={{ opacity: fade(f, dur) }}>
      <Kicker n="01" text="The shape of it" />
      <svg width={1920} height={1080} style={{ position: 'absolute' }}>
        <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill={C.dim} /></marker></defs>
        <Edge d="M520 470 H640" at={40} label="HTTP" lx={556} ly={500} />
        {SRC.map((_, i) => <Edge key={i} d={`M1120 470 C1200 470 1200 ${215 + i * 138} 1290 ${215 + i * 138}`} at={70 + i * 14} color={i === 4 ? C.up : C.dim} />)}
        <Edge d="M330 560 V700" at={150} color={C.amber} label="unsigned tx → user signs" lx={346} ly={640} />
      </svg>
      <Box x={110} y={360} w={410} h={200} title="Browser" lines={['Next.js 15 pages', 'wallet adapter', 'EventSource']} at={14} />
      <Box x={640} y={300} w={480} h={340} title="Sideline API (Vercel)" lines={['/api/wallet/[addr]', '/api/game/[id]', '/api/stream/[addr]  ← new', '/api/exit · /api/execute', '/api/replays · /api/slate']} at={28} tone={C.amber} />
      {SRC.map(([t, s, tone], i) => <Box key={t} x={1290} y={160 + i * 138} w={520} h={112} title={t} lines={[s]} at={70 + i * 14} tone={tone} />)}
      <Box x={110} y={710} w={410} h={120} title="Your wallet" lines={['Phantom, Solflare, Backpack']} at={150} tone={C.amber} />
      <CapScrim />
      <Caption items={[
        { from: 30, to: 230, kicker: 'no database, no keys held', text: 'Thin API routes over five public sources. State lives on Solana.' },
        { from: 250, to: dur - 20, text: 'The browser never sees a key. Exits come back unsigned, for your wallet to sign.' },
      ]} />
    </AbsoluteFill>
  );
};

// ---------- S3 read the wallet ----------
const Read: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const json = [
    'GET /prediction/v1/positions?ownerPubkey=EJ6j…m9G1',
    '{',
    '  "pubkey": "9GpfneGGjqkVH4mehK4TUrjHrs3zFi1xZxFtvXhkd1s8",',
    '  "marketId": "POLY-7326431-0",',
    '  "eventId": "POLY-1455055",',
    '  "isYes": true,',
    '  "contractsDecimal": "57.84",',
    '  "markPriceUsd": "120000",',
    '  "valueUsd": "6940800",',
    '  "eventMetadata": { "title": "Brentford FC vs. Arsenal FC" }',
    '}',
  ];
  const match = [
    '// each position → its game',
    'espn   = scoreboard(league, date)',
    '           .find(sameTeams)',
    'kalshi = "KXEPLGAME-" + date + teams',
    'prices = clob.history(token, "1m")',
  ];
  return (
    <AbsoluteFill style={{ opacity: fade(f, dur) }}>
      <Kicker n="02" text="Read any wallet" />
      <div style={{ position: 'absolute', left: 110, top: 190 }}><Code title="mainnet · read on 2026-12-02" w={1000} lines={json} hi={[{ from: 120, lines: [2, 6, 8] }]} size={24} at={8} /></div>
      <div style={{ position: 'absolute', left: 1150, top: 260 }}><Code title="game matching (simplified)" w={680} lines={match} hi={[{ from: 250, lines: [1, 2, 3, 4] }]} size={22} at={60} /></div>
      <CapScrim />
      <Caption items={[
        { from: 20, to: 230, kicker: 'one public call', text: 'Jupiter returns every open position for any wallet. No login, no export.' },
        { from: 245, to: dur - 20, text: 'Each one is matched to its game on ESPN, its twin on Kalshi, and its minute price history.' },
      ]} />
    </AbsoluteFill>
  );
};

// ---------- S4 swing attribution ----------
const Attribution: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const g = GOALS[0];
  const t0 = g.t - 420, t1 = g.t + 480;
  const W = 760, H = 420;
  const x = (t: number) => ((t - t0) / (t1 - t0)) * W;
  const y = (p: number) => 30 + (1 - (p - 0.3) / 0.4) * (H - 60);
  const d = stepD(GAME.series.filter(([t]) => t >= t0 - 60 && t <= t1), t1, x, y);
  const b = priceAt(GAME.series, g.t - 30), a = priceAt(GAME.series, g.t + 90);
  const win = tw(f, 200, 230);
  const val = tw(f, 300, 330);
  const code = [
    'for (const p of plays) {',
    '  const b = priceAt(series, p.t - 30)   // 30 s before',
    '  const a = priceAt(series, p.t + 90)   // 90 s after',
    '  const wpMove = |p.homeWinProb - prev.homeWinProb|',
    '  rank = (|a - b| + 0.6 * wpMove)',
    '       * (1 + 0.5 * importance(p))      // goals, turnovers',
    '}',
    'picked = strongest first, |Δ| ≥ 2¢,',
    '         one play per 100 s cluster',
  ];
  return (
    <AbsoluteFill style={{ opacity: fade(f, dur) }}>
      <Kicker n="03" text="Pin each swing to a play" />
      <div style={{ position: 'absolute', left: 110, top: 200 }}><Code title="src/lib/swings.ts (core, simplified)" w={900} lines={code} hi={[{ from: 190, lines: [1, 2] }, { from: 380, lines: [3, 4, 5] }, { from: 520, lines: [7, 8] }]} size={21} at={6} /></div>
      <div style={{ position: 'absolute', left: 1050, top: 210, width: W, opacity: tw(f, 40, 60) }}>
        <div style={{ fontFamily: F.mono, fontSize: 21, color: C.mute, marginBottom: 10 }}>{GAME.away} at {GAME.home} · Coventry to win · real minute prices</div>
        <svg width={W} height={H} style={{ borderRadius: 14, border: `1px solid ${C.line}`, background: C.panel }}>
          <rect x={x(g.t - 30)} y={0} width={(x(g.t + 90) - x(g.t - 30)) * win} height={H} fill="rgba(255,181,71,.10)" />
          <path d={d} fill="none" stroke={C.ink} strokeWidth={3} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - tw(f, 50, 150, EASE_MOVE)} />
          <line x1={x(g.t)} x2={x(g.t)} y1={0} y2={H} stroke={C.up} strokeWidth={2} strokeDasharray="6 6" opacity={tw(f, 150, 170)} />
          <text x={x(g.t) + 10} y={30} fill={C.up} fontFamily="JetBrains Mono" fontSize={20} opacity={tw(f, 150, 170)}>{"42' GOAL (ESPN wallclock)"}</text>
          <circle cx={x(g.t - 30)} cy={y(b)} r={9} fill={C.amber} opacity={win} />
          <circle cx={x(g.t + 90)} cy={y(a)} r={9} fill={C.amber} opacity={win} />
          <text x={x(g.t - 30) - 120} y={y(b) + 40} fill={C.amber} fontFamily="JetBrains Mono" fontSize={22} opacity={win}>−30 s {fmtC(b)}</text>
          <text x={x(g.t + 90) + 14} y={y(a) + 42} fill={C.amber} fontFamily="JetBrains Mono" fontSize={22} opacity={win}>+90 s {fmtC(a)}</text>
        </svg>
        <div style={{ marginTop: 18, fontFamily: F.mono, fontSize: 27, color: C.ink, opacity: val, whiteSpace: 'nowrap' }}>Δ = <span style={{ color: C.up }}>+{Math.round((a - b) * 100)}¢</span> · picked as the swing for this cluster</div>
      </div>
      <CapScrim />
      <Caption items={[
        { from: 20, to: 280, kicker: 'every ESPN play carries a wallclock', text: 'Compare the price 30 seconds before each play with 90 seconds after.' },
        { from: 300, to: 500, text: 'Rank by the move, boosted when the ESPN model moved too, or the play was a goal or turnover.' },
        { from: 515, to: dur - 20, text: 'Keep one play per cluster. That play is what Sideline shows, in dollars on your position.' },
      ]} />
    </AbsoluteFill>
  );
};

// ---------- S5 live stream from Solana ----------
const Stream: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const segs = [
    { w: 8, d: 150, label: 'header', sub: 'bytes 0–8', c: C.line },
    { w: 32, d: 400, label: 'owner pubkey', sub: 'bytes 8–40 · EJ6j…m9G1', c: C.up },
    { w: 54, d: 400, label: 'market, side, cost…', sub: 'bytes 40–94', c: C.line },
    { w: 8, d: 290, label: 'contracts (u64)', sub: 'bytes 94–102 · 57.84', c: C.amber },
    { w: 102, d: 460, label: '…', sub: '204 bytes in all', c: C.line },
  ];
  const sub = [
    '{ "method": "programSubscribe",',
    '  "params": ["3ZZuTbwC6aJbvteyVxXUS7gtFYdf7AuXeitx6VyvjvUp", {',
    '    "commitment": "confirmed",',
    '    "filters": [ { "dataSize": 204 },',
    '                 { "memcmp": { "offset": 8, "bytes": "<wallet>" } } ] } ] }',
  ];
  const log = [
    'subscribed  id 8353798',
    'change  slot 476645832  BzS6…mdb2',
    'change  slot 476645837  BzS6…mdb2',
  ];
  return (
    <AbsoluteFill style={{ opacity: fade(f, dur) }}>
      <Kicker n="04" text="Stream positions from Solana" />
      <div style={{ position: 'absolute', left: 110, top: 190, opacity: tw(f, 10, 30) }}>
        <div style={{ fontFamily: F.mono, fontSize: 21, color: C.mute, marginBottom: 10 }}>a Jupiter prediction position account, read on mainnet</div>
        <div style={{ display: 'flex', width: 1700 }}>
          {segs.map((s, i) => {
            const a = tw(f, 20 + i * 10, 36 + i * 10);
            return (
              <div key={i} style={{ width: s.d, height: 96, borderRight: `2px solid ${C.bg}`, background: s.c === C.line ? C.panel2 : s.c, opacity: a, padding: '10px 12px', boxSizing: 'border-box', color: s.c === C.line ? C.mute : C.bg, overflow: 'hidden' }}>
                <div style={{ fontFamily: F.sans, fontWeight: 600, fontSize: 22, whiteSpace: 'nowrap' }}>{s.label}</div>
                <div style={{ fontFamily: F.mono, fontSize: 17, whiteSpace: 'nowrap', marginTop: 6 }}>{s.sub}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 110, top: 380 }}><Code title="server: /api/stream/[addr] opens a websocket to mainnet" w={1080} lines={sub} hi={[{ from: 230, lines: [3, 4] }]} size={22} at={150} /></div>
      <div style={{ position: 'absolute', left: 1230, top: 380 }}><Code title="mainnet sample, all wallets, 30 s" w={580} lines={log} size={21} at={330} hi={[{ from: 380, lines: [1, 2] }]} /></div>
      <CapScrim />
      <Caption items={[
        { from: 20, to: 200, kicker: 'the RFS asked for RPC subscriptions', text: 'Every position is an account on Solana, and the owner sits at byte 8.' },
        { from: 215, to: 400, text: 'One programSubscribe, filtered to the wallet, catches every buy, sell and settle.' },
        { from: 415, to: dur - 20, text: 'Public RPC refuses browser origins, so the server holds the socket and relays it as events.' },
      ]} />
    </AbsoluteFill>
  );
};

// ---------- S6 exit ----------
const Exit: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const steps = [
    ['Tap Exit', 'POST /api/exit {owner, positionPubkey}', C.ink],
    ['Jupiter builds the sell', 'DELETE /positions/{pubkey} → base64 tx', C.ink],
    ['Unsigned, 744 bytes', 'built live on mainnet · nothing has moved', C.amber],
    ['Your wallet signs', 'Phantom / Solflare / Backpack', C.ink],
    ['Submit', 'POST /api/execute → Jupiter /execute', C.up],
  ] as const;
  return (
    <AbsoluteFill style={{ opacity: fade(f, dur) }}>
      <Kicker n="05" text="One-tap exit, your signature" />
      <div style={{ position: 'absolute', left: 110, top: 220 }}>
        {steps.map(([h, s, c], i) => {
          const a = tw(f, 20 + i * 45, 40 + i * 45);
          return (
            <div key={h} style={{ display: 'flex', gap: 26, alignItems: 'center', marginBottom: 26, opacity: a, transform: `translateX(${(1 - a) * -24}px)` }}>
              <div style={{ width: 56, height: 56, borderRadius: 28, border: `2px solid ${c}`, display: 'grid', placeItems: 'center', fontFamily: F.mono, fontSize: 24, color: c }}>{i + 1}</div>
              <div>
                <div style={{ fontFamily: F.sans, fontWeight: 600, fontSize: 36, color: C.ink }}>{h}</div>
                <div style={{ fontFamily: F.mono, fontSize: 22, color: C.mute, marginTop: 4 }}>{s}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Img src={staticFile('shots/hq-exit-ready.png')} style={{ position: 'absolute', right: 110, top: 180, width: 540, borderRadius: 18, border: `1px solid ${C.line}`, opacity: tw(f, 150, 175), transform: `translateY(${(1 - tw(f, 150, 175)) * 30}px)`, boxShadow: '0 30px 80px rgba(0,0,0,.5)' }} />
      <CapScrim />
      <Caption items={[
        { from: 20, to: 250, kicker: 'real transaction, any wallet', text: 'Jupiter builds the real sell for that exact position account.' },
        { from: 265, to: dur - 20, text: 'Sideline never holds a key. Nothing moves until the owner signs.' },
      ]} />
    </AbsoluteFill>
  );
};


// ---------- S6b trust, Blink, keeper, tests (added Dec 8) ----------
const Trust: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const rows = [
    ['Verify', 'src/lib/verify.ts · fee payer, signers, programs, exact position, fee cap, fresh blockhash + mainnet dry run', C.up],
    ['Blink', 'every exit is a Solana Action · /actions.json · sign from any wallet', C.sky],
    ['Keeper', 'Postgres pg_cron every minute → exit rules on live bids → Web Push, app closed', C.amber],
    ['Tests', '38 tests · property tests over 2,000 random games · CI on every push', C.ink],
  ] as const;
  return (
    <AbsoluteFill style={{ opacity: fade(f, dur) }}>
      <Kicker n="06" text="Checked before you sign, alerts while you're away" />
      <div style={{ position: 'absolute', left: 110, top: 230, width: 1700 }}>
        {rows.map(([k, v, c], i) => {
          const a = tw(f, 20 + i * 190, 40 + i * 190);
          return (
            <div key={k} style={{ display: 'flex', gap: 40, padding: '26px 0', borderTop: `1px solid ${C.line}`, opacity: a }}>
              <div style={{ width: 220, flexShrink: 0, fontFamily: F.mono, fontSize: 30, color: c, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{k}</div>
              <div style={{ fontFamily: F.sans, fontSize: 36, color: C.ink, lineHeight: 1.25 }}>{v}</div>
            </div>
          );
        })}
      </div>
      <CapScrim />
      <Caption items={[
        { from: 20, to: 360, kicker: 'live on production', text: 'Nothing reaches your wallet until seven checks pass.' },
        { from: 375, to: dur - 20, text: 'Exit rules keep watching after you close the tab.' },
      ]} />
    </AbsoluteFill>
  );
};

// ---------- S7 replay + honesty ----------
const Honest: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const rows = [
    ['Live', 'wallet read, prices, Kalshi, ESPN, exit build, position stream', C.up],
    ['Replay', 'finished games re-run minute by minute from recorded prices and plays', C.sky],
    ['Built-in', 'one-line explanation from the same numbers (Claude-ready, not switched on)', C.amber],
    ['Limits', "Jupiter's prediction API is beta and blocks the US and South Korea; Kalshi is a read-only reference", C.down],
  ] as const;
  return (
    <AbsoluteFill style={{ opacity: fade(f, dur) }}>
      <Kicker n="07" text="What is real, and the edges" />
      <div style={{ position: 'absolute', left: 110, top: 230, width: 1700 }}>
        {rows.map(([k, v, c], i) => {
          const a = tw(f, 20 + i * 40, 40 + i * 40);
          return (
            <div key={k} style={{ display: 'flex', gap: 40, padding: '26px 0', borderTop: `1px solid ${C.line}`, opacity: a }}>
              <div style={{ width: 220, flexShrink: 0, fontFamily: F.mono, fontSize: 30, color: c, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{k}</div>
              <div style={{ fontFamily: F.sans, fontSize: 38, color: C.ink, lineHeight: 1.25 }}>{v}</div>
            </div>
          );
        })}
      </div>
      <CapScrim />
      <Caption items={[{ from: 30, to: dur - 20, kicker: 'no invented data anywhere', text: 'Judges can try every flow on the live site, live or on replay.' }]} />
    </AbsoluteFill>
  );
};

// ---------- S8 outro ----------
const End: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: interpolate(f, [0, 12, dur - 20, dur], [0, 1, 1, 0], clamp) }}>
      <Logo size={110} />
      <div style={{ fontFamily: F.serif, fontSize: 96, color: C.ink, marginTop: 26 }}>Sideline</div>
      <div style={{ fontFamily: F.mono, fontSize: 44, color: C.amber, marginTop: 20 }}>sideline-smoky.vercel.app</div>
      <div style={{ fontFamily: F.mono, fontSize: 28, color: C.mute, marginTop: 20 }}>github.com/let-the-dreamers-rise/sideline</div>
    </AbsoluteFill>
  );
};

const S = [
  ['title', Title, 150], ['arch', Arch, 540], ['read', Read, 510], ['attr', Attribution, 720],
  ['stream', Stream, 660], ['exit', Exit, 540], ['trust', Trust, 780], ['honest', Honest, 450], ['end', End, 210],
] as const;
const voDuck = (f: number) => {
  let d = 1;
  for (const v of VO) { const a = v.frame, b = v.frame + v.dur; if (f > a - 12 && f < b + 15) d = Math.min(d, interpolate(f, [a - 12, a, b, b + 15], [1, 0.55, 0.55, 1], clamp)); }
  return d;
};
export const TECH_TOTAL = S.reduce((a, s) => a + s[2], 0);

export const Tech: React.FC<{ bgm: boolean }> = ({ bgm }) => {
  let at = 0;
  return (
    <Stage>
      {S.map(([k, Comp, dur]) => {
        const from = at; at += dur;
        return <Sequence key={k} from={from} durationInFrames={dur}><Comp dur={dur} /></Sequence>;
      })}
      {VO.map((v, i) => <Sequence key={'vo' + i} from={v.frame} durationInFrames={v.dur}><Audio src={staticFile('vo-tech/' + v.src)} /></Sequence>)}
      {bgm && <Audio src={staticFile('bgm-tech-house.mp3')} volume={(fr) => 0.16 * voDuck(fr) * interpolate(fr, [0, 30, TECH_TOTAL - 90, TECH_TOTAL], [0, 1, 1, 0], clamp)} loop />}
    </Stage>
  );
};
