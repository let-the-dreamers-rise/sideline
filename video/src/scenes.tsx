import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, F, EASE_IN, EASE_MOVE, EASE_OUT, clamp, tw } from './theme';
import { Caption, CapScrim, Logo, Stage, TitleCard } from './common';
import { Chart } from './Seismo';
import { CONTRACTS, GAME, GOALS, T0, T1, fmtC, fmtUsd, valueAt } from './data';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** piecewise time map: frame -> game seconds */
const track = (f: number, keys: [number, number][]) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [fa, ta] = keys[i], [fb, tb] = keys[i + 1];
    if (f <= fb) return lerp(ta, tb, interpolate(f, [fa, fb], [0, 1], { ...clamp, easing: EASE_MOVE }));
  }
  return keys[keys.length - 1][1];
};

/* ───────────── S01 cold open: one line, one quake ───────────── */
export const QUAKE_AT = 132; // local frame of the first goal (also the SFX pin)
export const ColdOpen: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const g = GOALS[0];
  const tNow = f < QUAKE_AT ? track(f, [[6, T0], [QUAKE_AT - 4, g.t - 20]]) : g.t + 40;
  const q = f < QUAKE_AT ? 0 : tw(f, QUAKE_AT, QUAKE_AT + 6);
  const punch = f >= QUAKE_AT ? 1 + 0.035 * Math.exp(-(f - QUAKE_AT) / 5) * Math.cos((f - QUAKE_AT) * 0.9) : 1;
  const flash = f >= QUAKE_AT ? Math.exp(-(f - QUAKE_AT) / 4) * 0.22 : 0;
  const out = interpolate(f, [dur - 12, dur], [1, 0], clamp);
  return (
    <Stage glow={false}>
      <AbsoluteFill style={{ opacity: out, transform: `scale(${punch})` }}>
        <div style={{ position: 'absolute', left: 200, top: 140, fontFamily: F.mono, fontSize: 30, letterSpacing: '0.12em', color: C.mute, opacity: tw(f, 4, 20), textTransform: 'uppercase' }}>
          {GAME.away} at {GAME.home} · {GAME.league} · {GAME.date} <span style={{ color: C.amber }}>· {f >= QUAKE_AT ? g.clock : 'live'}</span>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 210 }}>
          <Chart w={1480} h={400} tNow={tNow} tMax={g.t + 700} quake={[q]} grid={false} noise={1} clean={tw(f, QUAKE_AT, QUAKE_AT + 20) * 0.9} />
        </div>
        <div style={{ position: 'absolute', left: 200, top: 700, fontFamily: F.serif, fontSize: 112, lineHeight: 1, color: C.ink, letterSpacing: '-0.015em' }}>
          <span style={{ opacity: tw(f, QUAKE_AT + 16, QUAKE_AT + 30), display: 'inline-block', transform: `translateY(${(1 - tw(f, QUAKE_AT + 16, QUAKE_AT + 30)) * 24}px)` }}>
            Coventry: <span className="mono" style={{ fontFamily: F.mono, fontSize: 92, fontWeight: 700 }}>{fmtC(g.before)} → <span style={{ color: C.up }}>{fmtC(g.after)}</span></span>
          </span>
          <div style={{ marginTop: 26, color: C.mute, fontStyle: 'italic', opacity: tw(f, QUAKE_AT + 52, QUAKE_AT + 68), transform: `translateY(${(1 - tw(f, QUAKE_AT + 52, QUAKE_AT + 68)) * 24}px)` }}>Do you know why?</div>
        </div>
        <AbsoluteFill style={{ background: C.up, opacity: flash, mixBlendMode: 'screen' }} />
      </AbsoluteFill>
    </Stage>
  );
};

/* ───────────── S02 problem: three cards over a restless ticker ───────────── */
export const PROBLEM_CARDS = [
  { words: 'Your bet lives in a tab. The game is on another screen.'.split(' '), accent: [10, 11], sub: 'if you hold sports predictions on Solana' },
  { words: "You're up $50. Nobody tells you which play did it.".split(' '), accent: [6, 7] },
  { words: 'By the time you find the exit, the moment is gone.'.split(' '), accent: [10] },
];
export const Problem: React.FC<{ dur: number; card: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const per = Math.round(dur / 3);
  return (
    <Stage>
      <AbsoluteFill style={{ opacity: 0.16, top: 560 }}>
        <div style={{ position: 'absolute', left: -40, top: 0 }}><Chart w={2000} h={420} tNow={track(f, [[0, T0 + 600], [dur, T1]])} grid={false} clean={0} /></div>
      </AbsoluteFill>
      {PROBLEM_CARDS.map((c, i) => (
        <Sequence key={i} from={i * per} durationInFrames={per} layout="none">
          <TitleCard words={c.words} accent={c.accent} sub={c.sub} dur={per} size={i === 0 ? 96 : 104} />
        </Sequence>
      ))}
    </Stage>
  );
};

/* ───────────── S03 brand ───────────── */
const KICKER = 'GAME-DAY MODE FOR PREDICTION MARKETS · ON SOLANA';
export const Brand: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const draw = tw(f, 2, 26, EASE_MOVE);
  const chars = Math.floor(interpolate(f, [34, 34 + KICKER.length * 0.8], [0, KICKER.length], clamp));
  const exit = tw(f, dur - 12, dur, EASE_OUT);
  return (
    <Stage>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: 1 - exit, transform: `translateY(${-50 * exit}px) scale(${1 - 0.1 * exit})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
          <div style={{ transform: `scale(${0.8 + 0.2 * tw(f, 0, 18)})`, opacity: tw(f, 0, 10) }}><Logo size={150} draw={draw} /></div>
          <div style={{ display: 'flex', fontFamily: F.sans, fontWeight: 600, fontSize: 170, letterSpacing: '-0.035em', color: C.ink }}>
            {'Sideline'.split('').map((ch, i) => {
              const t = tw(f, 10 + i * 3, 22 + i * 3);
              return <span key={i} style={{ display: 'inline-block', opacity: t, transform: `scale(${1.5 - 0.5 * t})`, transformOrigin: '50% 100%', filter: `blur(${(1 - t) * 6}px)` }}>{ch}</span>;
            })}
          </div>
        </div>
        <div style={{ marginTop: 34, fontFamily: F.mono, fontSize: 28, letterSpacing: '0.2em', color: C.amber, height: 36 }}>
          {KICKER.slice(0, chars)}
          <span style={{ display: 'inline-block', width: 14, height: 28, marginLeft: 6, background: C.amber, opacity: f < 110 && Math.floor(f / 6) % 2 === 0 ? 1 : 0, verticalAlign: 'middle' }} />
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

/* ───────────── S04 the seismograph: every swing pinned to its play ───────────── */
const G1 = 150, G2 = 382, K0 = 520;
const PlayCard: React.FC<{ g: (typeof GOALS)[number]; f: number; at: number; until: number }> = ({ g, f, at, until }) => {
  const a = tw(f, at, at + 14);
  const o = 1 - tw(f, until, until + 10, EASE_OUT);
  if (f < at) return null;
  const d = CONTRACTS * (g.after - g.before);
  const scorer = g.text.match(/\. (.+?) \(/)?.[1] ?? '';
  return (
    <div style={{ position: 'absolute', left: 560, top: 70, width: 600, padding: '22px 26px', borderRadius: 18, background: 'rgba(16,20,26,.94)', border: `1.5px solid ${C.up}`, boxShadow: '0 0 0 6px rgba(49,227,160,.08), 0 30px 80px rgba(0,0,0,.5)', opacity: a * o, transform: `translateY(${(1 - a) * 26}px) scale(${0.96 + 0.04 * a})`, transformOrigin: '0 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 20, color: C.mute, letterSpacing: '0.06em' }}>
        <span>{g.clock} · GOAL</span><span>{GAME.home} {g.home}–{g.away} {GAME.away}</span>
      </div>
      <div style={{ marginTop: 12, fontFamily: F.sans, fontSize: 30, fontWeight: 600, color: C.ink, lineHeight: 1.2 }}>{scorer} scores for Coventry.</div>
      <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontFamily: F.mono, fontSize: 24, color: C.mute }}>Coventry {fmtC(g.before)} → {fmtC(g.after)}</span>
        <span style={{ fontFamily: F.mono, fontSize: 40, fontWeight: 700, color: C.up }}>{fmtUsd(d, true)}</span>
      </div>
    </div>
  );
};
export const SeismoScene: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const [g1, , g2] = [GOALS[0], null, GOALS[1]];
  const tNow = track(f, [[18, T0], [G1 - 6, g1.t - 30], [G1 + 2, g1.t + 50], [G1 + 96, g1.t + 50], [G2 - 4, g2.t - 30], [G2 + 2, g2.t + 50], [G2 + 100, g2.t + 50], [K0 - 10, T1]]);
  const q1 = f < G1 ? 0 : tw(f, G1, G1 + 6), q2 = f < G2 ? 0 : tw(f, G2, G2 + 6);
  const k = tw(f, K0, K0 + 80, EASE_MOVE);
  const inA = tw(f, 0, 22);
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  const val = valueAt(tNow);
  const hits = GOALS.filter((g) => g.t <= tNow);
  return (
    <Stage>
      <CapScrim />
      <AbsoluteFill style={{ opacity: out }}>
        <div style={{ position: 'absolute', left: 90, top: 80, width: 1260, height: 760, borderRadius: 26, background: C.panel, border: `1px solid ${C.line}`, opacity: inA, transform: `translateY(${(1 - inA) * 30}px)` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '22px 30px', borderBottom: `1px solid ${C.line}`, fontFamily: F.mono, fontSize: 20, color: C.mute }}>
            <span>{GAME.away} at {GAME.home} · {GAME.league} · {GAME.date}</span>
            <span><span style={{ color: C.amber }}>●</span> real Polymarket prices via Jupiter{k > 0 && <span style={{ color: C.sky, opacity: k }}>  ┅ Kalshi</span>}</span>
          </div>
          <div style={{ position: 'absolute', left: 30, top: 120 }}>
            <Chart w={1120} h={560} tNow={tNow} quake={[q1, q2]} kalshi={k} />
          </div>
          <PlayCard g={g1} f={f} at={G1 + 4} until={G1 + 96} />
          <PlayCard g={g2} f={f} at={G2 + 4} until={G2 + 100} />
          {k > 0.05 && (
            <div style={{ position: 'absolute', left: 30 + (1120 * (g1.t - T0)) / (T1 - T0) + 24, top: 440, fontFamily: F.mono, fontSize: 24, color: C.sky, opacity: tw(f, K0 + 30, K0 + 44), background: 'rgba(11,13,16,.85)', padding: '8px 12px', borderRadius: 10, border: `1px solid ${C.sky}55` }}>
              Kalshi {fmtC(0.39)} → {fmtC(0.6)} · same goal
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', left: 1390, top: 80, width: 440, height: 760, borderRadius: 26, background: C.panel, border: `1px solid ${C.line}`, padding: 32, boxSizing: 'border-box', opacity: tw(f, 8, 30), transform: `translateY(${(1 - tw(f, 8, 30)) * 30}px)` }}>
          <div style={{ fontFamily: F.mono, fontSize: 19, letterSpacing: '0.08em', color: C.mute }}>$100 ON COVENTRY AT KICKOFF</div>
          <div style={{ marginTop: 14, fontFamily: F.mono, fontSize: 66, fontWeight: 700, color: C.ink, letterSpacing: '-0.02em' }}>{fmtUsd(val)}</div>
          <div style={{ fontFamily: F.mono, fontSize: 24, color: val >= 100 ? C.up : C.down }}>{fmtUsd(val - 100, true)}</div>
          <div style={{ marginTop: 44, fontFamily: F.mono, fontSize: 18, letterSpacing: '0.08em', color: C.dim }}>PLAYS THAT MOVED IT</div>
          {GOALS.map((g, i) => {
            const on = hits.includes(g);
            if (!on) return null;
            return (
              <div key={i} style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 22, color: on ? C.ink : C.dim, opacity: on ? 1 : 0.35 }}>
                <span>{g.clock} · {fmtC(g.before)} → {fmtC(g.after)}</span>
                <span style={{ color: on ? C.up : C.dim }}>{fmtUsd(CONTRACTS * (g.after - g.before), true)}</span>
              </div>
            );
          })}
          <div style={{ position: 'absolute', left: 32, right: 32, bottom: 32, paddingTop: 20, borderTop: `1px solid ${C.line}`, fontFamily: F.mono, fontSize: 19, lineHeight: 1.5, color: C.sky, opacity: k }}>
            Cross-checked: Kalshi moved {fmtC(0.39)} → {fmtC(0.6)} on the same {GOALS[0].clock} goal.
          </div>
        </div>
      </AbsoluteFill>
      <Caption
        items={[
          { from: 26, to: G1 + 90, text: 'Every swing is pinned to the play that caused it.' },
          { from: G1 + 104, to: K0 - 12, text: 'In dollars, on the exact position you hold.' },
          { from: K0, to: dur - 14, text: <>Cross-checked on <span style={{ color: C.sky }}>Kalshi</span>: same goal, same jump. It's the game, not noise.</> },
        ]}
      />
    </Stage>
  );
};

/* ───────────── S05 real app replay footage ───────────── */
export const REPLAY_A = 330;
type Cam = { f: number; cx: number; cy: number; z: number };
const cam = (f: number, keys: Cam[]) => {
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) if (f >= keys[i].f && f <= keys[i + 1].f) { a = keys[i]; b = keys[i + 1]; break; }
  if (f < keys[0].f) b = a;
  const t = a.f === b.f ? 1 : interpolate(f, [a.f, b.f], [0, 1], { ...clamp, easing: EASE_MOVE });
  return { cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), z: lerp(a.z, b.z, t) };
};
export const Replay: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const inA = tw(f, 0, 20);
  const W = 0.82; // window scale
  const cut = tw(f, REPLAY_A - 6, REPLAY_A + 6);
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  // inner camera in footage pixels: wide, then onto the play card; after the cut, onto value + three opinions
  const c = cam(f, [
    { f: 0, cx: 960, cy: 540, z: 1 },
    { f: 50, cx: 960, cy: 540, z: 1 },
    { f: 90, cx: 690, cy: 732, z: 1.55 },
    { f: REPLAY_A - 8, cx: 690, cy: 732, z: 1.55 },
    { f: REPLAY_A - 7, cx: 960, cy: 540, z: 1 },
    { f: REPLAY_A + 40, cx: 960, cy: 540, z: 1 },
    { f: REPLAY_A + 80, cx: 1320, cy: 400, z: 1.6 },
    { f: dur, cx: 1320, cy: 400, z: 1.62 },
  ]);
  return (
    <Stage>
      <AbsoluteFill style={{ opacity: out }}>
        <div style={{ position: 'absolute', left: 960 - 960 * W, top: 24 + (1 - inA) * 30, width: 1920 * W, height: 1080 * W, opacity: inA, borderRadius: 26, overflow: 'hidden', boxShadow: '0 40px 120px rgba(0,0,0,.6)', border: `2px solid ${C.line}`, background: C.bg }}>
          <div style={{ position: 'absolute', width: 1920, height: 1080, transformOrigin: '0 0', transform: `scale(${W}) translate(${960 - c.cx * c.z}px, ${540 - c.cy * c.z}px) scale(${c.z})` }}>
            <Sequence durationInFrames={REPLAY_A + 6} layout="none">
              <AbsoluteFill style={{ opacity: 1 - cut }}><OffthreadVideo src={staticFile('clips/replayz.mp4')} startFrom={180} muted /></AbsoluteFill>
            </Sequence>
            <Sequence from={REPLAY_A - 6} layout="none">
              <AbsoluteFill style={{ opacity: cut }}><OffthreadVideo src={staticFile('clips/replayz.mp4')} startFrom={828} muted /></AbsoluteFill>
            </Sequence>
          </div>
        </div>
      </AbsoluteFill>
      <Caption
        y={930}
        items={[
          { from: 10, to: 84, kicker: 'the real app · NFL replay · Packers at Rams', text: 'Any finished game, any league. Real prices, real plays.' },
          { from: 98, to: REPLAY_A - 10, text: 'Each play that moved the price stops the clock and shows what it did to you.' },
          { from: REPLAY_A + 8, to: dur - 12, text: 'Kalshi and the ESPN model add a second and third opinion, where they cover the game.' },
        ]}
      />
    </Stage>
  );
};

/* ───────────── S06 wallet: paste any Solana wallet ───────────── */
export const Wallet: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const { cx, cy, z } = cam(f, [
    { f: 0, cx: 960, cy: 470, z: 0.88 },
    { f: 30, cx: 960, cy: 470, z: 0.9 },
    { f: 125, cx: 1010, cy: 200, z: 1.5 },
    { f: 235, cx: 1030, cy: 200, z: 1.52 },
    { f: 270, cx: 1330, cy: 440, z: 1.55 },
    { f: dur, cx: 1330, cy: 450, z: 1.6 },
  ]);
  const inA = tw(f, 0, 22);
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  return (
    <Stage>
      <AbsoluteFill style={{ opacity: inA * out }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: `translate(${960 - cx * z}px, ${470 - cy * z}px) scale(${z})`, transformOrigin: '0 0' }}>
          <Img src={staticFile('shots/wallet-top.png')} style={{ width: 1920, height: 1080, borderRadius: 24, boxShadow: '0 0 0 2px #252d38' }} />
        </div>
      </AbsoluteFill>
      <CapScrim />
      <Caption
        items={[
          { from: 10, to: 110, kicker: 'a real wallet, live on mainnet', text: 'Paste any Solana wallet. No sign-up, no export.' },
          { from: 124, to: 240, text: 'Open value, P&L and live games, updating as plays land.' },
          { from: 256, to: dur - 12, text: 'Every open position, synced to the game it depends on.' },
        ]}
      />
    </Stage>
  );
};

/* ───────────── S07 exit: one real Solana transaction ───────────── */
const CLICK = 96, READY = 150;
const Cursor: React.FC<{ x: number; y: number; press: number }> = ({ x, y, press }) => (
  <svg width={44} height={44} viewBox="0 0 24 24" style={{ position: 'absolute', left: x, top: y, transform: `scale(${1 - 0.15 * press})`, filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.6))' }}>
    <path d="M4 2 L4 19 L8.5 15 L11.5 22 L14.5 20.7 L11.6 14 L18 14 Z" fill={C.ink} stroke="#000" strokeWidth={1} />
  </svg>
);
export const Exit: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const W = 680, s = W / 1196; // hq capture is 4x
  const inA = tw(f, 0, 24);
  const b2 = tw(f, CLICK + 4, CLICK + 12), r = tw(f, READY, READY + 16);
  const hB = 916 * s, hR = 1512 * s;
  const h = lerp(hB, hR, r);
  const press = f >= CLICK && f < CLICK + 8 ? Math.sin(((f - CLICK) / 8) * Math.PI) : 0;
  const cx = interpolate(f, [40, CLICK - 4], [W + 220, W * 0.62], { ...clamp, easing: EASE_MOVE });
  const cy = interpolate(f, [40, CLICK - 4], [h + 160, 690 * s], { ...clamp, easing: EASE_MOVE });
  const ring = tw(f, READY + 30, READY + 70, EASE_MOVE);
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  const steps = [
    { k: '01', t: 'Tap exit', d: 'Sideline asks Jupiter to build the sell.' },
    { k: '02', t: 'Read it', d: 'Contracts, minimum price, fees, signer.' },
    { k: '03', t: 'Sign it', d: 'In your wallet. Nothing moves until you do.' },
  ];
  return (
    <Stage>
      <AbsoluteFill style={{ opacity: out }}>
        <div style={{ position: 'absolute', left: 200, top: 470 - h / 2, width: W, height: h, opacity: inA, transform: `translateY(${(1 - inA) * 40}px) scale(${1 - 0.02 * press})` }}>
          <Img src={staticFile('shots/hq-exit-before.png')} style={{ position: 'absolute', width: W, opacity: 1 - b2 }} />
          <Img src={staticFile('shots/hq-exit-building.png')} style={{ position: 'absolute', width: W, opacity: b2 * (1 - r) }} />
          <Img src={staticFile('shots/hq-exit-ready.png')} style={{ position: 'absolute', width: W, opacity: r, borderRadius: 18, boxShadow: `0 0 0 ${3 * ring * (1 - tw(f, READY + 110, READY + 140))}px ${C.up}, 0 0 ${60 * ring}px rgba(49,227,160,${0.25 * ring * (1 - tw(f, READY + 110, READY + 140))})` }} />
          {f < READY + 10 && f > 30 && <Cursor x={cx} y={cy} press={press} />}
        </div>
        <div style={{ position: 'absolute', left: 1000, top: 250, width: 760 }}>
          {steps.map((st, i) => {
            const a = tw(f, [30, READY + 10, READY + 60][i], [30, READY + 10, READY + 60][i] + 18);
            return (
              <div key={i} style={{ display: 'flex', gap: 30, marginBottom: 54, opacity: a, transform: `translateX(${(1 - a) * 30}px)` }}>
                <div style={{ fontFamily: F.mono, fontSize: 26, color: C.amber, paddingTop: 16 }}>{st.k}</div>
                <div>
                  <div style={{ fontFamily: F.serif, fontSize: 84, lineHeight: 1, color: C.ink }}>{st.t}</div>
                  <div style={{ marginTop: 10, fontFamily: F.sans, fontSize: 32, color: C.mute }}>{st.d}</div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <Caption
        items={[
          { from: 12, to: READY + 50, text: 'One tap builds a real exit transaction on Solana, through Jupiter.' },
          { from: READY + 64, to: dur - 12, kicker: 'built live on mainnet · 744 bytes · unsigned', text: 'The owner signs it. Sideline never holds keys and never trades for you.' },
        ]}
      />
    </Stage>
  );
};

/* ───────────── S08 why Solana / who / what next ───────────── */
export const VISION_CARDS: { words: string[]; accent: number[]; sub?: string }[] = [
  { words: 'Polymarket positions settle on Solana through Jupiter.'.split(' '), accent: [4], sub: 'public · readable in one call · exitable with one signature' },
  { words: 'Next: a push alert the second a play moves your money.'.split(' '), accent: [2, 3], sub: 'then every league, and every live event a market can follow' },
  { words: "Built for Solana's Request for Startups: game-day mode.".split(' '), accent: [6, 7], sub: 'live today: Polymarket via Jupiter · Kalshi as cross-check' },
  { words: 'Built by Ashwin Goyal.'.split(' '), accent: [2, 3], sub: 'solo builder · Mezo Buildathon winner' },
];
export const Vision: React.FC<{ dur: number }> = ({ dur }) => {
  const per = Math.round(dur / VISION_CARDS.length);
  return (
    <Stage>
      {VISION_CARDS.map((c, i) => (
        <Sequence key={i} from={i * per} durationInFrames={per} layout="none">
          <TitleCard words={c.words} accent={c.accent} sub={c.sub} dur={per} size={i === VISION_CARDS.length - 1 ? 128 : 96} />
        </Sequence>
      ))}
    </Stage>
  );
};

/* ───────────── S09 outro lockup ───────────── */
export const Outro: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const a = tw(f, 0, 22), b = tw(f, 16, 40), c = tw(f, 34, 58);
  const fade = interpolate(f, [dur - 20, dur], [1, 0], clamp);
  return (
    <Stage>
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: fade }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 30, opacity: a, transform: `scale(${0.94 + 0.06 * a})` }}>
          <Logo size={110} />
          <div style={{ fontFamily: F.sans, fontWeight: 600, fontSize: 124, letterSpacing: '-0.035em', color: C.ink }}>Sideline</div>
        </div>
        <div style={{ marginTop: 40, fontFamily: F.serif, fontSize: 70, color: C.ink, opacity: b, transform: `translateY(${(1 - b) * 20}px)`, textAlign: 'center', lineHeight: 1.1 }}>
          Every play moves your money. <span style={{ fontStyle: 'italic', color: C.amber }}>Now you can see it.</span>
        </div>
        <div style={{ marginTop: 54, fontFamily: F.mono, fontSize: 48, color: C.ink, opacity: c, padding: '16px 32px', border: `1px solid ${C.line}`, borderRadius: 14, background: C.panel }}>sideline-smoky.vercel.app</div>
        <div style={{ marginTop: 28, fontFamily: F.mono, fontSize: 26, letterSpacing: '0.12em', color: C.mute, opacity: c }}>SOLANA PERPS & PREDICTION MARKETS HACKATHON · DEC 2026</div>
      </AbsoluteFill>
    </Stage>
  );
};
