import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { beatF, clamp } from './theme';
import { Stage, TitleCard } from './common';
import { Brand, ColdOpen, Exit, Outro, Problem, QUAKE_AT, Replay, REPLAY_A, SeismoScene, Vision, Wallet } from './scenes';

// Single source of truth for the timeline. Shot boundaries sit on the 123 BPM grid (beatF).
const B = (a: number, b: number) => ({ from: beatF(a), dur: beatF(b) - beatF(a) });
export const SHOTS = {
  cold: { from: 0, dur: beatF(14) },
  problem: B(14, 44),
  brand: B(44, 56),
  seismo: B(56, 104),
  bridge: B(104, 110),
  replay: B(110, 156),
  wallet: B(156, 188),
  exit: B(188, 222),
  vision: B(222, 254),
  outro: { from: beatF(254), dur: 225 },
};
export const TOTAL = SHOTS.outro.from + SHOTS.outro.dur;

const s = SHOTS;
// SFX pin table: every entry anchored to a shot, never a bare frame number.
export const SFX: { from: number; src: string; volume: number; dur?: number; note: string }[] = [
  { from: s.cold.from + QUAKE_AT - 1, src: 'bass-hit-short.mp3', volume: 0.75, note: 'the 42nd-minute quake' },
  { from: s.cold.from + QUAKE_AT + 52, src: 'heartbeat-single.mp3', volume: 0.5, note: '"Do you know why?"' },
  ...[0, 1, 2].map((i) => ({ from: s.problem.from + Math.round((i * s.problem.dur) / 3) + 2, src: 'swoosh-quick.mp3', volume: 0.32 - i * 0.04, note: `problem card ${i + 1}` })),
  { from: s.brand.from + 8, src: 'transition-soft.mp3', volume: 0.5, note: 'wordmark presses in' },
  { from: s.brand.from + 34, src: 'typewriter-hit-soft.mp3', volume: 0.25, note: 'kicker types' },
  { from: s.brand.dur + s.brand.from - 12, src: 'whoosh-fast.mp3', volume: 0.35, note: 'brand lifts off to the chart' },
  { from: s.seismo.from + 150, src: 'bass-hit-short.mp3', volume: 0.55, note: '42\' goal quake' },
  { from: s.seismo.from + 382, src: 'bass-hit-short.mp3', volume: 0.5, note: '88\' goal quake' },
  { from: s.seismo.from + 520, src: 'sweep-digital.mp3', volume: 0.3, note: 'Kalshi line draws' },
  { from: s.bridge.from + 2, src: 'swoosh-quick.mp3', volume: 0.3, note: 'bridge card' },
  { from: s.replay.from + 2, src: 'whoosh-fast.mp3', volume: 0.3, note: 'footage window rises' },
  { from: s.replay.from + REPLAY_A - 6, src: 'swoosh-quick.mp3', volume: 0.22, note: 'cut to later in the game' },
  { from: s.wallet.from + 150, src: 'whoosh-fast.mp3', volume: 0.22, note: 'push to P&L' },
  { from: s.wallet.from + 300, src: 'whoosh-fast.mp3', volume: 0.18, note: 'push to positions' },
  { from: s.exit.from + 96, src: 'switch-click-quick.mp3', volume: 0.6, note: 'tap Exit' },
  { from: s.exit.from + 150, src: 'lock-quick.mp3', volume: 0.45, note: 'transaction ready' },
  ...[0, 1, 2].map((i) => ({ from: s.vision.from + Math.round((i * s.vision.dur) / 3) + 2, src: 'swoosh-quick.mp3', volume: 0.3 - i * 0.04, note: `vision card ${i + 1}` })),
  { from: s.outro.from - 140, src: 'riser-cine.mp3', volume: 0.35, dur: 140, note: 'riser into the lockup' },
  { from: s.outro.from, src: 'impact-cine-big.mp3', volume: 0.55, dur: 150, note: 'lockup lands (loudest moment)' },
  { from: s.outro.from + 30, src: 'sparkle.mp3', volume: 0.3, dur: 90, note: 'afterglow' },
];

export const Main: React.FC<{ bgm: boolean }> = ({ bgm }) => (
  <AbsoluteFill style={{ background: '#0b0d10' }}>
    <Sequence from={s.cold.from} durationInFrames={s.cold.dur}><ColdOpen dur={s.cold.dur} /></Sequence>
    <Sequence from={s.problem.from} durationInFrames={s.problem.dur}><Problem dur={s.problem.dur} card={0} /></Sequence>
    <Sequence from={s.brand.from} durationInFrames={s.brand.dur}><Brand dur={s.brand.dur} /></Sequence>
    <Sequence from={s.seismo.from} durationInFrames={s.seismo.dur}><SeismoScene dur={s.seismo.dur} /></Sequence>
    <Sequence from={s.bridge.from} durationInFrames={s.bridge.dur}>
      <Stage><TitleCard words={'This is the real app, replaying a real game.'.split(' ')} accent={[3]} dur={s.bridge.dur} size={100} /></Stage>
    </Sequence>
    <Sequence from={s.replay.from} durationInFrames={s.replay.dur}><Replay dur={s.replay.dur} /></Sequence>
    <Sequence from={s.wallet.from} durationInFrames={s.wallet.dur}><Wallet dur={s.wallet.dur} /></Sequence>
    <Sequence from={s.exit.from} durationInFrames={s.exit.dur}><Exit dur={s.exit.dur} /></Sequence>
    <Sequence from={s.vision.from} durationInFrames={s.vision.dur}><Vision dur={s.vision.dur} /></Sequence>
    <Sequence from={s.outro.from} durationInFrames={s.outro.dur}><Outro dur={s.outro.dur} /></Sequence>
    {bgm && (
      <Audio src={staticFile('bgm-tech-house.mp3')} volume={(f) => 0.34 * interpolate(f, [0, 20, TOTAL - 75, TOTAL], [0, 1, 1, 0], clamp)} />
    )}
    {SFX.map((x, i) => (
      <Sequence key={i} from={x.from} durationInFrames={x.dur ?? 60}><Audio src={staticFile('sfx/' + x.src)} volume={x.volume} /></Sequence>
    ))}
  </AbsoluteFill>
);
