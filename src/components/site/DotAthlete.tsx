"use client";
// A footballer drawn as a halftone point cloud. Fully procedural: a posed skeleton of capsules,
// sampled into ~9k surface points, lit per point (dot size = light), rotated by the cursor.
// When a play moves the price (`pulse` changes) the cloud shudders like a seismograph.
import { useEffect, useRef } from "react";

type V = [number, number, number];
const J: Record<string, V> = {
  pelvis: [0, 1.0, 0], chest: [0, 1.4, 0.02], neck: [0, 1.56, 0.01], head: [0, 1.69, 0.03],
  shL: [-0.21, 1.46, 0], shR: [0.21, 1.46, 0],
  elL: [-0.4, 1.26, 0.1], haL: [-0.55, 1.1, 0.24],
  elR: [0.4, 1.33, -0.12], haR: [0.6, 1.44, -0.2],
  hipL: [-0.1, 1.0, 0], hipR: [0.1, 1.0, 0],
  knL: [-0.13, 0.56, 0.04], anL: [-0.13, 0.11, -0.02], toL: [-0.13, 0.05, 0.15],
  knR: [0.15, 0.66, 0.3], anR: [0.13, 0.36, 0.58], toR: [0.13, 0.31, 0.72],
};
const BALL: V = [0.12, 0.13, 0.9];
// [from, to, r0, r1]
const BONES: [string, string, number, number][] = [
  ["pelvis", "chest", 0.15, 0.17], ["chest", "neck", 0.12, 0.06], ["shL", "shR", 0.075, 0.075], ["hipL", "hipR", 0.1, 0.1],
  ["shL", "elL", 0.055, 0.045], ["elL", "haL", 0.045, 0.035], ["shR", "elR", 0.055, 0.045], ["elR", "haR", 0.045, 0.035],
  ["hipL", "knL", 0.09, 0.06], ["knL", "anL", 0.06, 0.04], ["anL", "toL", 0.045, 0.04],
  ["hipR", "knR", 0.09, 0.06], ["knR", "anR", 0.06, 0.04], ["anR", "toR", 0.045, 0.04],
];

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Points (x,y,z) and normals, sampled uniformly by surface area. */
function build(n: number) {
  const r = rng(11);
  const shapes: { area: number; sample: () => [V, V] }[] = [];
  const sphere = (c: V, rad: number) => shapes.push({
    area: 4 * Math.PI * rad * rad,
    sample: () => { const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); const nn: V = [s * Math.cos(th), u, s * Math.sin(th)]; return [[c[0] + nn[0] * rad, c[1] + nn[1] * rad, c[2] + nn[2] * rad], nn]; },
  });
  for (const [a, b, r0, r1] of BONES) {
    const A = J[a], B = J[b], ax = sub(B, A), L = len(ax), d = norm(ax);
    const up: V = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = norm(cross(d, up)), v = cross(d, u);
    shapes.push({
      area: Math.PI * (r0 + r1) * L,
      sample: () => { const t = r(), th = r() * Math.PI * 2, rad = r0 + (r1 - r0) * t; const nn: V = [u[0] * Math.cos(th) + v[0] * Math.sin(th), u[1] * Math.cos(th) + v[1] * Math.sin(th), u[2] * Math.cos(th) + v[2] * Math.sin(th)];
        return [[A[0] + ax[0] * t + nn[0] * rad, A[1] + ax[1] * t + nn[1] * rad, A[2] + ax[2] * t + nn[2] * rad], nn]; },
    });
    sphere(A, r0); sphere(B, r1);
  }
  sphere(J.head, 0.115); sphere(BALL, 0.11);
  const total = shapes.reduce((s, x) => s + x.area, 0);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), S = new Float32Array(n * 3);
  let k = 0;
  for (const sh of shapes) {
    const m = Math.round((sh.area / total) * n);
    for (let i = 0; i < m && k < n; i++, k++) {
      const [p, nn] = sh.sample();
      P.set(p, k * 3); N.set(nn, k * 3);
      S.set([(r() - 0.5) * 6, r() * 4 - 1, (r() - 0.5) * 6], k * 3); // scattered start for the assemble-in
    }
  }
  return { P, N, S, n: k };
}

export default function DotAthlete({ pulse = 0, className = "" }: { pulse?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shake = useRef(0);
  const last = useRef(pulse);
  useEffect(() => { if (pulse !== last.current) { last.current = pulse; shake.current = 1; } }, [pulse]);

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.innerWidth < 768;
    const { P, N, S, n } = build(small ? 5200 : 9000);
    const order = new Uint32Array(n), depth = new Float32Array(n);
    const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), lit = new Float32Array(n);
    let W = 0, H = 0, dpr = 1;
    const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(cv);
    const mouse = { x: -1e4, y: -1e4, tx: 0, ty: 0 };
    let yaw = -0.55, pitch = 0.08;
    const onMove = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.tx = (e.clientX / window.innerWidth - 0.5); mouse.ty = (e.clientY / window.innerHeight - 0.5); };
    const onLeave = () => { mouse.x = mouse.y = -1e4; };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
    io.observe(cv);

    const L = norm([-0.55, 0.65, 0.55]);
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || !W) return;
      const t = (now - t0) / 1000;
      const asm = reduce ? 1 : Math.min(1, t / 2.6), e = 1 - Math.pow(1 - asm, 4);
      yaw += ((-0.55 + mouse.tx * 0.9 + Math.sin(t * 0.25) * 0.12) - yaw) * 0.04;
      pitch += ((0.08 + mouse.ty * 0.25) - pitch) * 0.04;
      shake.current *= 0.94;
      const sk = shake.current;
      const cy = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const scale = Math.min(W / 1.9, H / 2.05), ox = W * 0.5, oy = H * 0.94, cam = 4.2;
      for (let i = 0; i < n; i++) {
        const j = i * 3;
        let x = P[j] * e + S[j] * (1 - e), y = P[j + 1] * e + S[j + 1] * (1 - e), z = P[j + 2] * e + S[j + 2] * (1 - e);
        x -= 0.03; z -= 0.3;
        if (sk > 0.01) { const w = Math.sin(y * 38 + t * 50) * sk * 0.05; x += w; z += w * 0.5; }
        const rx = x * cy + z * syw, rz = -x * syw + z * cy;
        const ry = (y - 0.95) * cp - rz * sp + 0.95, rz2 = (y - 0.95) * sp + rz * cp;
        const f = cam / (cam - rz2);
        let px = ox + rx * scale * f, py = oy - ry * scale * f;
        const dx = px - mouse.x, dy = py - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 9000) { const k = (1 - d2 / 9000) * 26; const dd = Math.sqrt(d2) || 1; px += (dx / dd) * k; py += (dy / dd) * k; }
        const nx = N[j] * cy + N[j + 2] * syw, nz = -N[j] * syw + N[j + 2] * cy, ny = N[j + 1] * cp - nz * sp, nz2 = N[j + 1] * sp + nz * cp;
        sx[i] = px; sy[i] = py; sz[i] = rz2; depth[i] = rz2; order[i] = i;
        lit[i] = Math.max(0, nx * L[0] + ny * L[1] + nz2 * L[2]) * 0.85 + 0.15 + (nz2 > 0 ? 0 : -0.1);
      }
      order.sort((a, b) => depth[a] - depth[b]);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // ground: a faint dotted pitch ellipse
      ctx.fillStyle = "rgba(255,181,71,0.18)";
      for (let a = 0; a < 140; a++) { const th = (a / 140) * Math.PI * 2; ctx.fillRect(ox + Math.cos(th) * scale * 0.75, oy + Math.sin(th) * scale * 0.09, 1.4, 1.4); }
      for (let o = 0; o < n; o++) {
        const i = order[o];
        const l = Math.max(0, Math.min(1, lit[i]));
        const s = (0.5 + l * 2.1) * (small ? 0.9 : 1);
        const fade = 0.35 + 0.65 * Math.min(1, Math.max(0, (sz[i] + 0.8) / 1.6));
        const warm = l > 0.62;
        ctx.fillStyle = warm ? `rgba(255,${190 + Math.round(l * 50)},${90 + Math.round(l * 80)},${(0.55 + l * 0.45) * fade})` : `rgba(${150 + Math.round(l * 90)},${120 + Math.round(l * 70)},${90 + Math.round(l * 40)},${(0.35 + l * 0.5) * fade})`;
        ctx.fillRect(sx[i] - s / 2, sy[i] - s / 2, s, s);
      }
      if (reduce && asm >= 1) cancelAnimationFrame(raf);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave); };
  }, []);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none block h-full w-full ${className}`} />;
}
