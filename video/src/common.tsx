import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { C, F, EASE_IN, clamp, tw } from './theme';

export const Stage: React.FC<{ children?: React.ReactNode; glow?: boolean }> = ({ children, glow = true }) => (
  <AbsoluteFill style={{ background: C.bg }}>
    {glow && (
      <AbsoluteFill style={{ background: 'radial-gradient(1400px 620px at 18% -12%, rgba(255,181,71,0.09), transparent 60%), radial-gradient(1100px 520px at 92% -18%, rgba(108,182,255,0.08), transparent 60%)' }} />
    )}
    {children}
  </AbsoluteFill>
);

/** Bottom caption. Readable floor: ≥5% of frame height. */
export const Caption: React.FC<{ items: { from: number; to: number; text: React.ReactNode; kicker?: string }[]; y?: number }> = ({ items, y = 920 }) => {
  const f = useCurrentFrame();
  return (
    <>
      {items.map((c, i) => {
        if (f < c.from - 2 || f > c.to + 12) return null;
        const a = tw(f, c.from, c.from + 14);
        const o = interpolate(f, [c.to, c.to + 10], [1, 0], clamp);
        return (
          <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: a * o, transform: `translateY(${(1 - a) * 18}px)` }}>
            {c.kicker && <div style={{ fontFamily: F.mono, fontSize: 28, letterSpacing: '0.16em', color: C.amber, textTransform: 'uppercase', marginBottom: 12 }}>{c.kicker}</div>}
            <div style={{ fontFamily: F.sans, fontWeight: 500, fontSize: 58, lineHeight: 1.16, color: C.ink, textAlign: 'center', maxWidth: 1720, letterSpacing: '-0.01em', textShadow: '0 2px 24px rgba(0,0,0,.8)' }}>{c.text}</div>
          </div>
        );
      })}
    </>
  );
};
export const CapScrim: React.FC = () => <AbsoluteFill style={{ background: 'linear-gradient(to top, rgba(11,13,16,.96) 0, rgba(11,13,16,.85) 170px, rgba(11,13,16,0) 330px)' }} />;

/** Dark letterpress title card (paper-title-card grammar re-skinned to the product). */
export const TitleCard: React.FC<{ words: string[]; accent: number[]; sub?: string; dur: number; size?: number }> = ({ words, accent, sub, dur, size = 104 }) => {
  const f = useCurrentFrame();
  const out = interpolate(f, [dur - 10, dur], [1, 0], clamp);
  const ul = tw(f, 10 + words.length * 3.5, 30 + words.length * 3.5);
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: out }}>
      <div style={{ textAlign: 'center', maxWidth: 1560 }}>
        <div style={{ fontFamily: F.serif, fontSize: size, lineHeight: 1.08, color: C.ink, letterSpacing: '-0.015em', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: '0.24em' }}>
          {words.map((w, i) => {
            const t = interpolate(f, [4 + i * 3.5, 4 + i * 3.5 + 10], [0, 1], { ...clamp, easing: EASE_IN });
            const acc = accent.includes(i);
            return (
              <span key={i} style={{ display: 'inline-block', opacity: t, transform: `scale(${1.28 - 0.28 * t})`, filter: `blur(${(1 - t) * 7}px)`, fontStyle: acc ? 'italic' : 'normal', color: acc ? C.amber : undefined }}>{w}</span>
            );
          })}
        </div>
        <div style={{ height: 5, width: 200, margin: '40px auto 0', borderRadius: 3, background: C.amber, transform: `scaleX(${ul})` }} />
        {sub && <div style={{ fontFamily: F.mono, fontSize: 32, letterSpacing: '0.08em', color: C.mute, marginTop: 34, opacity: tw(f, 18, 34), textTransform: 'uppercase' }}>{sub}</div>}
      </div>
    </AbsoluteFill>
  );
};

export const Logo: React.FC<{ size: number; draw?: number }> = ({ size, draw = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <rect width="64" height="64" rx="14" fill="#07090c" stroke={C.line} strokeWidth="1" />
    <path d="M10 44 L24 30 L33 37 L54 16" stroke={C.up} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
    <rect x="8" y="50" width={48 * draw} height="4" rx="2" fill={C.amber} />
  </svg>
);
