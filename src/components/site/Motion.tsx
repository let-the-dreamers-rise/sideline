"use client";
import { Fragment, useEffect, useState, type ElementType, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import Lenis from "lenis";

/** Masked word-by-word reveal. Renders plain readable text; CSS hides it only when JS is on. */
export function Reveal({ text, as: Tag = "h2", className = "", delay = 0 }: { text: string; as?: ElementType; className?: string; delay?: number }) {
  const lines = text.split("\n");
  let i = delay;
  return (
    <Tag className={className} data-reveal="">
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.split(" ").map((w, wi) => (
            <Fragment key={wi}><span className="rv-w"><span style={{ ["--i" as string]: i++ }}>{w}</span></span>{" "}</Fragment>
          ))}
        </span>
      ))}
    </Tag>
  );
}

/** Children enter one after another as the block scrolls in. */
export function Stagger({ children, className = "", as: Tag = "div" }: { children: ReactNode[]; className?: string; as?: ElementType }) {
  return (
    <Tag className={className} data-stagger="">
      {children.map((c, i) => <div key={i} style={{ ["--i" as string]: i }}>{c}</div>)}
    </Tag>
  );
}

/** One observer for the whole page: reveals once, loops toggle so they pause offscreen. Plus Lenis smooth scroll. */
export function SiteMotion() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const once = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); once.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
    const toggle = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("in", e.isIntersecting)), { rootMargin: "80px" });
    const scan = () => {
      document.querySelectorAll(".site [data-reveal]:not(.in), .site [data-stagger]:not(.in)").forEach((el) => once.observe(el));
      document.querySelectorAll(".site .loop, .site .tape-host").forEach((el) => toggle.observe(el));
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    let lenis: Lenis | null = null;
    let raf = 0;
    if (!reduce) {
      lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
      const loop = (t: number) => { lenis!.raf(t); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
      const onClick = (e: MouseEvent) => {
        const a = (e.target as HTMLElement).closest("a[href^='#']") as HTMLAnchorElement | null;
        if (!a) return;
        const el = document.querySelector(a.getAttribute("href")!);
        if (el) { e.preventDefault(); lenis!.scrollTo(el as HTMLElement, { offset: -20 }); }
      };
      document.addEventListener("click", onClick);
      return () => { document.removeEventListener("click", onClick); cancelAnimationFrame(raf); lenis?.destroy(); once.disconnect(); toggle.disconnect(); mo.disconnect(); };
    }
    return () => { once.disconnect(); toggle.disconnect(); mo.disconnect(); };
  }, []);
  return null;
}

/** Reduced-motion preference that matches the server render on first paint (avoids hydration mismatch). */
export function useReduce() {
  const r = useReducedMotion();
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m && !!r;
}
