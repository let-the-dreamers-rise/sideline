import Link from "next/link";

export function Nav() {
  return (
    <nav className="flex items-center justify-between py-5">
      <Link href="/" className="flex items-center gap-2.5">
        <img src="/icon.svg" alt="" className="h-8 w-8" />
        <span className="text-[19px] font-semibold tracking-tight">Sideline</span>
      </Link>
      <div className="flex items-center gap-4 text-[13px] text-mute">
        <Link href="/about" className="hidden hover:text-ink sm:inline">How it works</Link>
        <a href="https://github.com/let-the-dreamers-rise/sideline" target="_blank" className="hidden hover:text-ink sm:inline">GitHub</a>
      </div>
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line pt-6 text-[12px] leading-relaxed text-dim">
      Sideline reads public data from Jupiter (Polymarket on Solana), Kalshi and ESPN. Not financial advice. Prediction markets are not available in every country; trading goes through Jupiter, which enforces its own eligibility rules. Built for the Solana Perps &amp; Prediction Markets hackathon, Dec 2026.
    </footer>
  );
}
