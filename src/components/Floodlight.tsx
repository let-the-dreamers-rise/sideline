"use client";
// Floodlight: a stadium-scoreboard glyph field lit by drifting floodlights.
// Each cell is an LED-matrix character (·, +, ¢, digits) whose brightness and colour come from soft light
// blobs that drift, follow the cursor, and flare when `pulse` changes (a play landing). Canvas 2D, capped
// at 30 fps, paused off screen, a single still frame for reduced motion.
import { useEffect, useRef } from "react";

type RGB = [number, number, number];
const AMBER: RGB = [255, 181, 71], UP: RGB = [49, 227, 160], SKY: RGB = [108, 182, 255], WARM: RGB = [255, 226, 190], DOWN: RGB = [255, 84, 104];
const DIGITS = "0123456789";

function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; }

export default function Floodlight({ className = "", density = 1, intensity = 1, pulse = 0, pulseColor = "up", focus }: {
  className?: string; density?: number; intensity?: number; pulse?: number; pulseColor?: "up" | "down" | "amber";
  /** where the light pools, as fractions of the box (default: upper middle) */
  focus?: [number, number];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const flare = useRef({ t: -10, color: UP as RGB });
  const fx = focus?.[0] ?? 0.62, fy = focus?.[1] ?? 0.34;

  useEffect(() => { if (pulse) flare.current = { t: performance.now() / 1000, color: pulseColor === "down" ? DOWN : pulseColor === "amber" ? AMBER : UP }; }, [pulse, pulseColor]);

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d", { alpha: true }); if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, cell = 16, cols = 0, rows = 0, dpr = 1, raf = 0, visible = true, last = 0;
    const mouse = { x: fx, y: fy, tx: fx, ty: fy, on: 0, v: 0 };

    const size = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      cell = Math.round((w < 640 ? 12 : 15) / Math.max(0.5, density));
      cols = Math.ceil(w / cell); rows = Math.ceil(h / cell);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `500 ${Math.round(cell * 0.72)}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
    };

    const draw = (now: number) => {
      const t = now / 1000;
      mouse.x += (mouse.tx - mouse.x) * 0.06; mouse.y += (mouse.ty - mouse.y) * 0.06; mouse.v += (mouse.on - mouse.v) * 0.05;
      const fl = flare.current, age = t - fl.t, flareA = age >= 0 && age < 2.4 ? Math.pow(1 - age / 2.4, 2) : 0;
      // light sources in box fractions: [x, y, radius, strength, colour]
      const L: [number, number, number, number, RGB][] = [
        [fx + Math.sin(t * 0.13) * 0.16, fy + Math.cos(t * 0.11) * 0.12, 0.34, 1.0, AMBER],
        [fx - 0.34 + Math.sin(t * 0.09 + 2) * 0.12, fy + 0.3 + Math.cos(t * 0.15) * 0.1, 0.26, 0.55, SKY],
        [fx + 0.26 + Math.cos(t * 0.07 + 1) * 0.1, fy + 0.44 + Math.sin(t * 0.12) * 0.08, 0.22, 0.5, UP],
        [mouse.x, mouse.y, 0.16, 0.55 * mouse.v, WARM],
      ];
      if (flareA > 0) L.push([fx, fy, 0.18 + (1 - flareA) * 0.5, 1.4 * flareA, fl.color]);
      const aspect = w / Math.max(1, h);
      ctx.clearRect(0, 0, w, h);
      const scan = (t * 0.09) % 1.4 - 0.2; // slow LED refresh sweep, top to bottom
      for (let r = 0; r < rows; r++) {
        const ny = (r + 0.5) / rows;
        for (let c = 0; c < cols; c++) {
          const nx = (c + 0.5) / cols;
          let I = 0, cr = 0, cg = 0, cb = 0;
          for (const [lx, ly, rad, s, col] of L) {
            const dx = (nx - lx) * aspect, dy = ny - ly;
            const v = s * Math.exp(-(dx * dx + dy * dy) / (rad * rad));
            I += v; cr += col[0] * v; cg += col[1] * v; cb += col[2] * v;
          }
          const sd = ny - scan; I *= 1 + 0.35 * Math.exp(-(sd * sd) / 0.002);
          I *= intensity * (w < 640 ? 0.55 : 1);
          if (I < 0.05) continue;
          const id = r * 977 + c * 131;
          const hv = hash(id);
          // per-cell twinkle; digits re-roll on their own slow clock like a scoreboard
          const tw = 0.75 + 0.25 * Math.sin(t * (0.6 + hv * 1.8) + hv * 40);
          const a = Math.min(1, I * tw);
          let ch: string;
          if (a < 0.16) ch = "·";
          else if (a < 0.3) ch = hv < 0.5 ? "·" : "+";
          else if (a < 0.62) ch = hv < 0.35 ? "+" : hv < 0.6 ? "¢" : "·";
          else ch = DIGITS[Math.floor(hash(id + Math.floor(t * (0.4 + hv)) * 7919) * 10)];
          const k = 1 / Math.max(1e-4, I / intensity);
          ctx.fillStyle = `rgba(${Math.min(255, cr * k) | 0},${Math.min(255, cg * k) | 0},${Math.min(255, cb * k) | 0},${(0.05 + a * 0.72).toFixed(3)})`;
          ctx.fillText(ch, c * cell + cell / 2, r * cell + cell / 2);
        }
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || now - last < 33) return;
      last = now; draw(now);
    };

    size();
    const ro = new ResizeObserver(() => { size(); if (reduce) draw(4000); });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "100px" });
    io.observe(cv);
    const host = cv.parentElement;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = cv.getBoundingClientRect();
      mouse.tx = (e.clientX - r.left) / r.width; mouse.ty = (e.clientY - r.top) / r.height; mouse.on = 1;
    };
    const onLeave = () => { mouse.on = 0; };
    host?.addEventListener("pointermove", onMove); host?.addEventListener("pointerleave", onLeave);
    // fonts can arrive after first paint; redraw with the right face
    document.fonts?.ready.then(() => { size(); if (reduce) draw(4000); });
    if (reduce) draw(4000); else raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); host?.removeEventListener("pointermove", onMove); host?.removeEventListener("pointerleave", onLeave); };
  }, [density, intensity, fx, fy]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
