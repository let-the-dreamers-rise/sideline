import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, F, EASE_IN, EASE_MOVE, clamp, tw } from './theme';
import { Caption, CapScrim, Stage } from './common';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type Cam = { f: number; cx: number; cy: number; z: number };
const cam = (f: number, keys: Cam[]) => {
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) if (f >= keys[i].f && f <= keys[i + 1].f) { a = keys[i]; b = keys[i + 1]; break; }
  if (f < keys[0].f) b = a;
  const t = a.f === b.f ? 1 : interpolate(f, [a.f, b.f], [0, 1], { ...clamp, easing: EASE_MOVE });
  return { cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), z: lerp(a.z, b.z, t) };
};

/* ───────────── S06 live: a real wallet during a real NFL game (2x captures, Dec 6, 49ers at Giants) ───────────── */
// Captures are 2560x1600 (the app at 1280x800, 2x), laid out here in a 1920x1200 space. Camera coordinates are in that space.
export const LIVE_CUT = 170; // wallet page hands over to the game room
export const LIVE_R2 = 300; // the next play lands (a Giants pass)
export const LIVE_SWING = 430; // the sack lands (SFX pin)
const ROOM = [
  { from: LIVE_CUT, src: 'shots/live/r1.png', clock: 'Q1 3:15' },
  { from: LIVE_R2, src: 'shots/live/r2.png', clock: 'Q1 2:55' },
  { from: LIVE_SWING, src: 'shots/live/r3.png', clock: 'Q1 0:49' },
];
export const Live: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const inA = tw(f, 0, 20);
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  const W = 0.78;
  const c = cam(f, [
    { f: 0, cx: 960, cy: 560, z: 1 },
    { f: 40, cx: 960, cy: 560, z: 1 },
    { f: 125, cx: 1000, cy: 330, z: 1.4 },
    { f: LIVE_CUT - 7, cx: 1000, cy: 330, z: 1.42 },
    { f: LIVE_CUT - 6, cx: 960, cy: 560, z: 1 },
    { f: LIVE_CUT + 30, cx: 960, cy: 560, z: 1 },
    { f: LIVE_CUT + 90, cx: 1150, cy: 660, z: 1.36 },
    { f: LIVE_SWING + 50, cx: 1150, cy: 660, z: 1.38 },
    { f: LIVE_SWING + 110, cx: 900, cy: 880, z: 1.68 },
    { f: dur, cx: 900, cy: 884, z: 1.7 },
  ]);
  const flash = (at: number) => interpolate(f, [at, at + 4, at + 30], [0, 1, 0], clamp);
  return (
    <Stage>
      <AbsoluteFill style={{ opacity: out }}>
        <div style={{ position: 'absolute', left: 960 - 960 * W, top: 74 + (1 - inA) * 30, width: 1920 * W, height: 1080 * W, opacity: inA, borderRadius: 26, overflow: 'hidden', boxShadow: '0 40px 120px rgba(0,0,0,.6)', border: `2px solid ${C.line}`, background: C.bg }}>
          <div style={{ position: 'absolute', width: 1920, height: 1200, transformOrigin: '0 0', transform: `scale(${W}) translate(${960 - c.cx * c.z}px, ${540 - c.cy * c.z}px) scale(${c.z})` }}>
            <Img src={staticFile('shots/live/wallet.png')} style={{ position: 'absolute', width: 1920, height: 1200, opacity: f < LIVE_CUT ? 1 : 0 }} />
            {ROOM.map((r, i) => {
              const a = i === 0 ? (f >= LIVE_CUT - 6 ? 1 : 0) : tw(f, r.from - 3, r.from + 5);
              return f >= r.from - 6 ? <Img key={i} src={staticFile(r.src)} style={{ position: 'absolute', width: 1920, height: 1200, opacity: a }} /> : null;
            })}
            {/* a soft ring on the play card each time a new play lands */}
            {[LIVE_R2, LIVE_SWING].map((at, i) => (
              <div key={i} style={{ position: 'absolute', left: 482, top: 776, width: 834, height: 262, borderRadius: 18, boxShadow: `0 0 0 ${4 * flash(at)}px ${i ? C.up : C.down}, 0 0 ${80 * flash(at)}px ${i ? 'rgba(49,227,160,.5)' : 'rgba(255,84,104,.45)'}` }} />
            ))}
          </div>
        </div>
        <LiveBadge f={f} clock={null} />
      </AbsoluteFill>
      <CapScrim />
      <Caption
        items={[
          { from: 12, to: LIVE_CUT - 12, kicker: 'live · Sunday · 49ers at Giants · a real wallet on mainnet', text: 'A real wallet that put $64.69 on the 49ers. Sideline just follows it.' },
          { from: LIVE_CUT + 10, to: LIVE_R2 - 8, text: 'A 49ers fumble: −$2.75 on this wallet, shown as it happens.' },
          { from: LIVE_R2 + 6, to: LIVE_SWING - 8, text: 'A Giants pass: another −$2.75. The value moves with the game.' },
          { from: LIVE_SWING + 6, to: dur - 12, text: 'Then a sack: +$4.58. Sideline names the play and what it paid.' },
        ]}
      />
    </Stage>
  );
};
const LiveBadge: React.FC<{ f: number; clock: string | null }> = ({ f, clock }) => {
  const a = tw(f, 10, 30);
  const pulse = 0.55 + 0.45 * Math.abs(Math.sin(f / 12));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, margin: '0 auto', width: 'fit-content', top: 16, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 18px', borderRadius: 999, background: 'rgba(11,13,16,.85)', border: `1px solid ${C.line}`, opacity: a, fontFamily: F.mono, fontSize: 22, letterSpacing: '0.12em', color: C.ink }}>
      <span style={{ width: 12, height: 12, borderRadius: 6, background: C.down, opacity: pulse }} />LIVE GAME, NOT A REPLAY{clock ? <span style={{ color: C.amber }}>· {clock}</span> : null}
    </div>
  );
};

/* ───────────── S07 exit: one real Solana transaction, checked before you sign ───────────── */
const CLICK = 96, READY = 150, CHECKS = READY + 40;
const Cursor: React.FC<{ x: number; y: number; press: number }> = ({ x, y, press }) => (
  <svg width={44} height={44} viewBox="0 0 24 24" style={{ position: 'absolute', left: x, top: y, transform: `scale(${1 - 0.15 * press})`, filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.6))' }}>
    <path d="M4 2 L4 19 L8.5 15 L11.5 22 L14.5 20.7 L11.6 14 L18 14 Z" fill={C.ink} stroke="#000" strokeWidth={1} />
  </svg>
);
export const EXIT_CHECKS_AT = READY + 110;
export const Exit2: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const inA = tw(f, 0, 24);
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  const r = tw(f, READY, READY + 14);
  const press = f >= CLICK && f < CLICK + 8 ? Math.sin(((f - CLICK) / 8) * Math.PI) : 0;
  const WX = 860, WY = 50, WW = 960, WH = 820; // window on screen
  const c = cam(f, [
    { f: 0, cx: 1605, cy: 540, z: 1.55 },
    { f: CHECKS, cx: 1605, cy: 540, z: 1.55 },
    { f: CHECKS + 75, cx: 1605, cy: 1165, z: 1.6 },
    { f: dur, cx: 1605, cy: 1175, z: 1.62 },
  ]);
  const toWin = (x: number, y: number) => ({ x: WW / 2 + (x - c.cx) * c.z, y: WH / 2 + (y - c.cy) * c.z });
  const btn = toWin(1605, 770);
  const cx = interpolate(f, [40, CLICK - 4], [WW + 80, btn.x], { ...clamp, easing: EASE_MOVE });
  const cy = interpolate(f, [40, CLICK - 4], [WH + 60, btn.y], { ...clamp, easing: EASE_MOVE });
  const steps = [
    { k: '01', t: 'Tap exit', d: 'Jupiter builds the real sell transaction.', at: 30 },
    { k: '02', t: 'Check it', d: '7 checks and a mainnet dry run, before your wallet opens.', at: CHECKS },
    { k: '03', t: 'Sign it', d: 'In your wallet. Sideline never holds keys.', at: READY + 200 },
  ];
  return (
    <Stage>
      <AbsoluteFill style={{ opacity: out }}>
        <div style={{ position: 'absolute', left: WX, top: WY + (1 - inA) * 40, width: WW, height: WH, opacity: inA, borderRadius: 24, overflow: 'hidden', border: `2px solid ${C.line}`, boxShadow: '0 40px 120px rgba(0,0,0,.6)', background: C.bg, transform: `scale(${1 - 0.01 * press})` }}>
          <div style={{ position: 'absolute', width: 1920, height: 2100, transformOrigin: '0 0', transform: `translate(${WW / 2 - c.cx * c.z}px, ${WH / 2 - c.cy * c.z}px) scale(${c.z})` }}>
            <Img src={staticFile('shots/live/exit-before.png')} style={{ position: 'absolute', width: 1920, height: 2100 }} />
            <Img src={staticFile('shots/live/exit-building.png')} style={{ position: 'absolute', width: 1920, height: 2100, opacity: tw(f, CLICK + 4, CLICK + 10) * (1 - r) }} />
            <Img src={staticFile('shots/live/exit-ready.png')} style={{ position: 'absolute', width: 1920, height: 2100, opacity: r }} />
          </div>
          {f > 30 && f < READY + 10 && <Cursor x={cx} y={cy} press={press} />}
        </div>
        <div style={{ position: 'absolute', left: 120, top: 200, width: 680 }}>
          {steps.map((st, i) => {
            const a = tw(f, st.at, st.at + 18);
            return (
              <div key={i} style={{ display: 'flex', gap: 30, marginBottom: 54, opacity: a, transform: `translateX(${(1 - a) * 30}px)` }}>
                <div style={{ fontFamily: F.mono, fontSize: 26, color: C.amber, paddingTop: 16 }}>{st.k}</div>
                <div>
                  <div style={{ fontFamily: F.serif, fontSize: 84, lineHeight: 1, color: C.ink }}>{st.t}</div>
                  <div style={{ marginTop: 10, fontFamily: F.sans, fontSize: 32, color: C.mute, lineHeight: 1.25 }}>{st.d}</div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <CapScrim />
      <Caption
        items={[
          { from: 12, to: CHECKS - 10, kicker: 'later · 49ers up · +$6.36', text: 'One tap builds a real exit transaction through Jupiter.' },
          { from: CHECKS + 6, to: dur - 12, kicker: 'built live on mainnet · checked before you sign · 7/7', text: 'Every instruction is checked before your wallet opens.' },
        ]}
      />
    </Stage>
  );
};

/* ───────────── S08 the full app: four pages, one deck ───────────── */
export const APP_PAGES = [
  { src: 'shots/app-rules.png', name: 'Exit rules', line: 'A stop-loss on every position.', zoom: 1.45, origin: '25% 72%' },
  { src: 'shots/app-alerts.png', name: 'Alerts', line: 'An inbox for every big swing.', zoom: 1.7, origin: '35% 66%' },
  { src: 'shots/app-history.png', name: 'History', line: 'Every real trade, with realized P&L.', zoom: 1.35, origin: '35% 25%' },
  { src: 'shots/app-backtest.png', name: 'Backtest lab', line: 'See which rules paid on real games.', zoom: 1.7, origin: '96% 30%' },
];
export const AppTour: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const head = 20; // title beat before the first page
  const per = Math.round((dur - head) / APP_PAGES.length);
  const idx = Math.max(0, Math.min(APP_PAGES.length - 1, Math.floor((f - head) / per)));
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  const titleA = tw(f, 0, 18);
  return (
    <Stage>
      <AbsoluteFill style={{ opacity: out }}>
        <div style={{ position: 'absolute', left: 110, top: 150, width: 520 }}>
          <div style={{ fontFamily: F.mono, fontSize: 26, letterSpacing: '0.16em', color: C.amber, textTransform: 'uppercase', opacity: titleA }}>not a demo tab</div>
          <div style={{ fontFamily: F.serif, fontSize: 96, lineHeight: 1.02, color: C.ink, marginTop: 14, opacity: titleA, transform: `translateY(${(1 - titleA) * 20}px)` }}>A full app for <span style={{ fontStyle: 'italic', color: C.amber }}>game day.</span></div>
          <div style={{ marginTop: 56 }}>
            {APP_PAGES.map((p, i) => {
              const a = tw(f, 14 + i * 5, 32 + i * 5);
              const on = f >= head && i === idx;
              const k = on ? tw(f, head + i * per, head + i * per + 12) : 0;
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 18, height: 76, opacity: a * (on ? 1 : 0.42), transform: `translateX(${(1 - a) * 24 + k * 10}px)` }}>
                  <span style={{ width: 5, height: 40 * k, borderRadius: 3, background: C.amber }} />
                  <span style={{ fontFamily: F.sans, fontWeight: 600, fontSize: 44, color: on ? C.ink : C.mute }}>{p.name}</span>
                </div>
              );
            })}
          </div>
        </div>
        {APP_PAGES.map((p, i) => {
          const s0 = head + i * per;
          if (f < s0 - 14 || f > s0 + per + 14) return null;
          const enter = tw(f, s0 - 14, s0 + 10);
          const leave = i === APP_PAGES.length - 1 ? 0 : tw(f, s0 + per - 14, s0 + per + 10, EASE_IN);
          const drift = interpolate(f, [s0, s0 + per], [0, 1], clamp);
          return (
            <div key={i} style={{ position: 'absolute', left: 700, top: 120, width: 1140, height: 712, borderRadius: 22, overflow: 'hidden', border: `2px solid ${C.line}`, boxShadow: '0 40px 120px rgba(0,0,0,.65)', opacity: enter * (1 - leave), transform: `translateY(${(1 - enter) * 60 - leave * 40}px) scale(${0.96 + 0.04 * enter - 0.03 * leave})`, background: C.bg }}>
              <Img src={staticFile(p.src)} style={{ width: 1140, height: 712, objectFit: 'cover', objectPosition: 'top left', transform: `scale(${1.02 + (p.zoom - 1.02) * interpolate(f, [s0 + 20, s0 + 70], [0, 1], { ...clamp, easing: EASE_MOVE }) + 0.03 * drift})`, transformOrigin: p.origin }} />
            </div>
          );
        })}
      </AbsoluteFill>
      <Caption
        y={900}
        items={APP_PAGES.map((p, i) => ({ from: head + i * per + 6, to: head + (i + 1) * per - 8, text: p.line }))}
      />
    </Stage>
  );
};
