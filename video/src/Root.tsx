import React, { useEffect, useState } from 'react';
import { Composition, continueRender, delayRender } from 'remotion';
import { Main, TOTAL } from './Main';
import { Tech, TECH_TOTAL } from './Tech';
import './fonts';

const FontGate: React.FC<{ bgm: boolean; tech?: boolean }> = (p) => {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const want = ['400 80px "Instrument Serif"', 'italic 400 80px "Instrument Serif"', '500 40px "Inter Tight"', '600 40px "Inter Tight"', '700 40px "JetBrains Mono"', '400 40px "JetBrains Mono"'];
    Promise.all(want.map((w) => document.fonts.load(w))).finally(() => continueRender(h));
  }, [h]);
  return p.tech ? <Tech bgm={p.bgm} /> : <Main bgm={p.bgm} />;
};

export const Root: React.FC = () => (
  <>
    <Composition id="SidelinePitch" component={FontGate} durationInFrames={TOTAL} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
    <Composition id="SidelineTech" component={FontGate} durationInFrames={TECH_TOTAL} fps={30} width={1920} height={1080} defaultProps={{ bgm: true, tech: true }} />
  </>
);
