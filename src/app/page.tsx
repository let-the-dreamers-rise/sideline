import type { Metadata } from "next";
import "@/components/site/site.css";
import { SiteMotion } from "@/components/site/Motion";
import Hero from "@/components/site/Hero";
import { SiteNav, Marquee, BeforeAfter } from "@/components/site/Intro";
import Story from "@/components/site/Story";
import Bento from "@/components/site/Bento";
import { Toy, Stats, Faq, Closing, SiteFooter } from "@/components/site/Outro";

export const metadata: Metadata = {
  title: "Sideline — every play moves your money",
  description: "The live game-day screen for prediction-market positions on Solana. Every swing tied to the play that caused it, explained in one line, with your exit one signature away.",
};

export default function Landing() {
  return (
    <div className="site">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--needle)] focus:px-4 focus:py-2 focus:text-black">Skip to content</a>
      <SiteMotion />
      <SiteNav />
      <main id="main">
        <Hero />
        <Marquee />
        <BeforeAfter />
        <Story />
        <Bento />
        <Toy />
        <Stats />
        <Faq />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}
