import Link from "next/link";
import Floodlight from "./Floodlight";

/** Stadium backdrop for the app pages: floodlight beams and a faint LED glyph field, fixed behind the content. */
function Backdrop() {
  return (
    <div aria-hidden className="app-atmo pointer-events-none fixed inset-x-0 top-0 -z-10 h-[90vh] overflow-hidden">
      <div className="beam beam-l" /><div className="beam beam-r" />
      <div className="field absolute inset-0"><Floodlight intensity={0.42} focus={[0.7, 0.18]} /></div>
      <div className="absolute inset-0 bg-[linear-gradient(transparent_40%,var(--color-bg)_95%)]" />
    </div>
  );
}

export function Nav() {
  return (
    <>
      <Backdrop />
      <nav className="sticky top-3 z-30 mb-5 mt-3 flex items-center justify-between rounded-full border border-white/[0.07] bg-[#0e1216]/60 py-2 pl-3 pr-2 shadow-[inset_0_1px_0_rgba(255,255,255,.05)] backdrop-blur-xl">
        <Link href="/" className="press flex items-center gap-2.5">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <span className="text-[18px] font-bold tracking-tight">Sideline</span>
        </Link>
        <div className="flex items-center gap-1 text-[13px] font-medium text-mute">
          <Link href="/about" className="press hidden rounded-full px-3.5 py-1.5 hover:bg-white/[0.06] hover:text-ink sm:inline">How it works</Link>
          <a href="https://github.com/let-the-dreamers-rise/sideline" target="_blank" rel="noreferrer" className="press hidden rounded-full px-3.5 py-1.5 hover:bg-white/[0.06] hover:text-ink sm:inline">GitHub</a>
          <Link href="/w/demo" className="press rounded-full bg-gradient-to-b from-[#ffc56b] to-[#ffad33] px-4 py-1.5 font-semibold text-bg shadow-[0_8px_24px_-10px_rgba(255,181,71,.7)]">Live wallet</Link>
        </div>
      </nav>
    </>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line pt-6 text-[12px] leading-relaxed text-dim">
      Sideline reads public data from Jupiter (Polymarket on Solana), Kalshi and ESPN. Not financial advice. Prediction markets are not available in every country; trading goes through Jupiter, which enforces its own eligibility rules. Built for the Solana Perps &amp; Prediction Markets hackathon, Dec 2026.
    </footer>
  );
}
