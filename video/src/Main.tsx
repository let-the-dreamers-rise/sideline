import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from 'remotion';
import { beatF, clamp } from './theme';
import { Brand, ColdOpen, Outro, Problem, QUAKE_AT, Replay, REPLAY_A, SeismoScene, Vision, VISION_CARDS } from './scenes';
import VO from './vo.json';
import { APP_PAGES, AppTour, Exit2, EXIT_CHECKS_AT, Live, LIVE_CUT, LIVE_R2, LIVE_SWING } from './scenes2';

// Single source of truth for the timeline. Shot boundaries sit on the 123 BPM grid (beatF).
const B = (a: number, b: number) => ({ from: beatF(a), dur: beatF(b) - beatF(a) });
export const SHOTS = {
  cold: { from: 0, dur: beatF(14) },
  problem: B(14, 35),
  brand: B(35, 47),
  seismo: B(47, 95),
  replay: B(95, 139),
  live: B(139, 183),
  exit: B(183, 217),
  app: B(217, 253),
  vision: B(253, 293),
  outro: { from: beatF(293), dur: 225 },
};
export const TOTAL = SHOTS.outro.from + SHOTS.outro.dur;

// Measured peak position inside each file (frames @30fps). Pins name the VISUAL frame; we subtract the lag.
const PEAK: Record<string, number> = {
  'bass-hit-short.mp3': 4, 'heartbeat-single.mp3': 1, 'impact-cine-big.mp3': 66, 'lock-quick.mp3': 4, 'riser-cine.mp3': 31,
  'sparkle.mp3': 44, 'sweep-digital.mp3': 12, 'switch-click-quick.mp3': 1, 'swoosh-quick.mp3': 10, 'transition-soft.mp3': 14,
  'typewriter-hit-soft.mp3': 5, 'whoosh-fast.mp3': 22,
};
const s = SHOTS;
type Pin = { at: number; src: string; volume: number; dur?: number; note: string };
const pin = (at: number, src: string, volume: number, note: string, dur?: number): Pin => ({ at, src, volume, note, dur });
const per = (sh: { from: number; dur: number }, n: number, i: number) => sh.from + Math.round((i * sh.dur) / n);
// SFX pin table: every entry anchored to a shot, never a bare frame number.
export const SFX: Pin[] = [
  pin(s.cold.from + QUAKE_AT, 'bass-hit-short.mp3', 0.8, 'the 42nd-minute quake'),
  pin(s.cold.from + QUAKE_AT + 52, 'heartbeat-single.mp3', 0.9, '"Do you know why?"'),
  ...[0, 1, 2].map((i) => pin(per(s.problem, 3, i) + 8, 'swoosh-quick.mp3', 0.9 - i * 0.12, `problem card ${i + 1}`)),
  pin(s.brand.from + 12, 'transition-soft.mp3', 0.9, 'wordmark presses in'),
  pin(s.brand.from + 36, 'typewriter-hit-soft.mp3', 0.9, 'kicker types'),
  pin(s.brand.from + s.brand.dur - 6, 'whoosh-fast.mp3', 0.9, 'brand lifts off to the chart'),
  pin(s.seismo.from + 150, 'bass-hit-short.mp3', 0.75, "42' goal quake"),
  pin(s.seismo.from + 382, 'bass-hit-short.mp3', 0.7, "88' goal quake"),
  pin(s.seismo.from + 530, 'sweep-digital.mp3', 0.9, 'Kalshi line draws'),
  pin(s.replay.from + 10, 'whoosh-fast.mp3', 0.9, 'footage window rises'),
  pin(s.replay.from + REPLAY_A, 'swoosh-quick.mp3', 0.7, 'cut to later in the game'),
  pin(s.live.from + 10, 'whoosh-fast.mp3', 0.85, 'live window rises'),
  pin(s.live.from + LIVE_CUT, 'swoosh-quick.mp3', 0.7, 'cut to the game room'),
  pin(s.live.from + LIVE_R2, 'switch-click-quick.mp3', 0.6, 'next play lands'),
  pin(s.live.from + LIVE_SWING, 'bass-hit-short.mp3', 0.7, 'the sack lands'),
  pin(s.exit.from + 96, 'switch-click-quick.mp3', 0.8, 'tap Exit'),
  pin(s.exit.from + 150, 'lock-quick.mp3', 0.7, 'transaction ready'),
  pin(s.exit.from + EXIT_CHECKS_AT, 'sparkle.mp3', 0.45, 'checks pass 7/7', 100),
  ...APP_PAGES.map((_, i) => pin(s.app.from + 20 + Math.round(((s.app.dur - 20) * i) / APP_PAGES.length), 'swoosh-quick.mp3', 0.75 - i * 0.08, `app page ${i + 1}`)),
  ...VISION_CARDS.map((_, i) => pin(per(s.vision, VISION_CARDS.length, i) + 8, 'swoosh-quick.mp3', 0.85 - i * 0.1, `vision card ${i + 1}`)),
  pin(s.outro.from, 'riser-cine.mp3', 0.7, 'riser peaks into the lockup', 40),
  pin(s.outro.from + 2, 'impact-cine-big.mp3', 0.9, 'lockup lands (loudest moment)', 200),
  pin(s.outro.from + 40, 'sparkle.mp3', 0.5, 'afterglow', 100),
];
const SFX_FROM = SFX.map((x) => Math.max(0, x.at - (PEAK[x.src] ?? 0)));

// Duck the music ~6 dB around each sound effect so the effects read.
const duck = (f: number) => {
  let d = 1;
  for (const x of SFX) { const k = f - x.at; if (k > -14 && k < 20) d = Math.min(d, interpolate(k, [-14, -4, 8, 20], [1, 0.5, 0.5, 1], clamp)); }
  return d;
};
// Voiceover: music sits ~7 dB lower under each line, with short ramps.
const voDuck = (f: number) => {
  let d = 1;
  for (const v of VO) { const a = v.frame, b = v.frame + v.dur; if (f > a - 12 && f < b + 15) d = Math.min(d, interpolate(f, [a - 12, a, b, b + 15], [1, 0.45, 0.45, 1], clamp)); }
  return d;
};

export const Main: React.FC<{ bgm: boolean }> = ({ bgm }) => (
  <AbsoluteFill style={{ background: '#0b0d10' }}>
    <Sequence from={s.cold.from} durationInFrames={s.cold.dur}><ColdOpen dur={s.cold.dur} /></Sequence>
    <Sequence from={s.problem.from} durationInFrames={s.problem.dur}><Problem dur={s.problem.dur} card={0} /></Sequence>
    <Sequence from={s.brand.from} durationInFrames={s.brand.dur}><Brand dur={s.brand.dur} /></Sequence>
    <Sequence from={s.seismo.from} durationInFrames={s.seismo.dur}><SeismoScene dur={s.seismo.dur} /></Sequence>
    <Sequence from={s.replay.from} durationInFrames={s.replay.dur}><Replay dur={s.replay.dur} /></Sequence>
    <Sequence from={s.live.from} durationInFrames={s.live.dur}><Live dur={s.live.dur} /></Sequence>
    <Sequence from={s.exit.from} durationInFrames={s.exit.dur}><Exit2 dur={s.exit.dur} /></Sequence>
    <Sequence from={s.app.from} durationInFrames={s.app.dur}><AppTour dur={s.app.dur} /></Sequence>
    <Sequence from={s.vision.from} durationInFrames={s.vision.dur}><Vision dur={s.vision.dur} /></Sequence>
    <Sequence from={s.outro.from} durationInFrames={s.outro.dur}><Outro dur={s.outro.dur} /></Sequence>
    {bgm && (
      <Audio src={staticFile('bgm-tech-house.mp3')} volume={(f) => 0.34 * Math.min(duck(f), voDuck(f)) * interpolate(f, [0, 20, TOTAL - 75, TOTAL], [0, 1, 1, 0], clamp)} />
    )}
    {VO.map((v, i) => (
      <Sequence key={'vo' + i} from={v.frame} durationInFrames={v.dur}><Audio src={staticFile('vo/' + v.src)} volume={1} /></Sequence>
    ))}
    {SFX.map((x, i) => (
      <Sequence key={i} from={SFX_FROM[i]} durationInFrames={x.dur ?? 60}><Audio src={staticFile('sfx/' + x.src)} volume={x.volume} /></Sequence>
    ))}
  </AbsoluteFill>
);
