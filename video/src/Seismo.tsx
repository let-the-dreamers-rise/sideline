import React from 'react';
import { C, F } from './theme';
import { GAME, GOALS, T0, T1, noisePts, priceAt, stepD, lineD, fmtC } from './data';

/** The product's seismograph: raw tremor underneath, the clean price on top, a needle at "now", quake bars at the plays. */
export const Chart: React.FC<{ w: number; h: number; tNow: number; quake?: number[]; kalshi?: number; grid?: boolean; noise?: number; clean?: number; tMax?: number }> = ({ w, h, tNow, quake = [], kalshi = 0, grid = true, noise = 1, clean = 1, tMax = T1 }) => {
  const pad = 18;
  const x = (t: number) => ((t - T0) / (tMax - T0)) * w;
  const y = (p: number) => pad + (1 - Math.max(0, Math.min(1, p))) * (h - 2 * pad);
  const nz = noisePts(GAME.series, tNow);
  const p = priceAt(GAME.series, tNow);
  const kEnd = T0 + (T1 - T0) * kalshi;
  return (
    <svg width={w} height={h} style={{ overflow: 'visible' }}>
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
        <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={C.ink} stopOpacity="0.10" /><stop offset="1" stopColor={C.ink} stopOpacity="0" /></linearGradient>
      </defs>
      {grid && [0.25, 0.5, 0.75].map((v) => (
        <g key={v}>
          <line x1={0} x2={w} y1={y(v)} y2={y(v)} stroke={C.line} strokeDasharray="3 6" />
          <text x={w + 14} y={y(v) + 6} fill={C.dim} fontFamily={F.mono} fontSize={17}>{Math.round(v * 100)}¢</text>
        </g>
      ))}
      {grid && Array.from({ length: 11 }, (_, i) => <line key={i} x1={(w * i) / 10} x2={(w * i) / 10} y1={0} y2={h} stroke={C.line} strokeOpacity={0.45} />)}
      <path d={lineD(nz, x, y)} stroke={C.mute} strokeOpacity={0.55 * noise} strokeWidth={1.6} fill="none" />
      <path d={stepD(GAME.series, tNow, x, y) + `V${h}H${x(T0)}Z`} fill="url(#fade)" opacity={clean} />
      <path d={stepD(GAME.series, tNow, x, y)} stroke={C.ink} strokeWidth={3} fill="none" opacity={clean} strokeLinejoin="round" />
      {kalshi > 0 && <path d={stepD(GAME.kalshi, kEnd, x, y)} stroke={C.sky} strokeWidth={3} strokeDasharray="10 7" fill="none" />}
      {GOALS.map((g, i) => {
        const q = quake[i] ?? 0; if (q <= 0) return null;
        const top = y(g.after), bot = y(g.before);
        const yy = bot + (top - bot) * Math.min(1, q);
        return (
          <g key={i}>
            <line x1={x(g.t)} x2={x(g.t)} y1={bot + 10} y2={yy} stroke={C.up} strokeWidth={10} filter="url(#glow)" opacity={0.9} />
            <line x1={x(g.t)} x2={x(g.t)} y1={bot + 10} y2={yy} stroke={C.up} strokeWidth={4} strokeLinecap="round" />
          </g>
        );
      })}
      <line x1={x(tNow)} x2={x(tNow)} y1={0} y2={h} stroke={C.amber} strokeWidth={1.6} opacity={0.85} />
      <circle cx={x(tNow)} cy={y(p)} r={16} fill={C.amber} opacity={0.25} filter="url(#glow)" />
      <circle cx={x(tNow)} cy={y(p)} r={8} fill={C.amber} />
      <text x={x(tNow) + 16} y={y(p) - 16} fill={C.amber} fontFamily={F.mono} fontSize={22} fontWeight={700}>{fmtC(p)}</text>
    </svg>
  );
};
