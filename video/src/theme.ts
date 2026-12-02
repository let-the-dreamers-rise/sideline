import { Easing, interpolate } from 'remotion';
// Tokens lifted from the product (src/app/globals.css) — the video wears the app's own skin.
export const C = {
  bg: '#0b0d10', panel: '#10141a', panel2: '#151b23', line: '#252d38', ink: '#eef1f4', mute: '#a7b0bb', dim: '#6b7581',
  up: '#31e3a0', down: '#ff5468', amber: '#ffb547', sky: '#6cb6ff',
};
export const F = {
  serif: '"Instrument Serif", ui-serif, Georgia, serif',
  sans: '"Inter Tight", ui-sans-serif, system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};
// Motion voice: confident fintech, sports energy. One easing family for everything.
export const EASE_IN = Easing.bezier(0.16, 1, 0.3, 1); // entrances
export const EASE_MOVE = Easing.bezier(0.33, 0, 0.15, 1); // camera / moves
export const EASE_OUT = Easing.bezier(0.5, 0, 0.75, 0); // exits
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const tw = (f: number, a: number, b: number, ease = EASE_IN) => interpolate(f, [a, b], [0, 1], { ...clamp, easing: ease });
// 123 BPM tech-house; beat 1 lands at 1.486 s.
export const BEAT = 30 * (60 / 123.047);
export const beatF = (n: number) => Math.round(44.58 + n * BEAT);
