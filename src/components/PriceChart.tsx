"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PricePoint, Swing } from "@/lib/types";

export interface Line { id: string; label: string; color: string; series: PricePoint[]; dashed?: boolean; dotted?: boolean; focus?: boolean }

interface Props {
  lines: Line[];
  swings?: Swing[];
  from: number;
  to: number;
  cursor?: number;          // replay head (unix s); lines are clipped to it
  height?: number;
  onPickSwing?: (s: Swing) => void;
  activeSwingId?: string;
  kalshi?: { color: string; p: number; label: string }[];
}

export default function PriceChart({ lines, swings = [], from, to, cursor, height = 260, onPickSwing, activeSwingId, kalshi = [] }: Props) {
  const W = 1000, H = height, PADL = 8, PADR = 46, PADT = 14, PADB = 22;
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [sx, setSx] = useState(1);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => { const w = el.getBoundingClientRect().width; if (w) setSx(W / w); });
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const head = cursor ?? to;
  const x = (t: number) => PADL + ((t - from) / Math.max(1, to - from)) * (W - PADL - PADR);
  const y = (p: number) => PADT + (1 - p) * (H - PADT - PADB);

  const ghosts = useMemo(() => cursor == null ? [] : lines.filter((l) => !l.dashed && !l.dotted).map((l) => {
    const pts = l.series.filter((p) => p.t >= from && p.t <= to);
    let d = "";
    pts.forEach((p, i) => { d += (i ? "L" : "M") + x(p.t).toFixed(1) + "," + y(p.p).toFixed(1) + (i < pts.length - 1 ? "H" + x(pts[i + 1].t).toFixed(1) : ""); });
    return { l, d };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [lines, from, to, cursor == null, H]);
  const paths = useMemo(() => lines.map((l) => {
    const pts = l.series.filter((p) => p.t >= from && p.t <= head);
    if (!pts.length) return { l, d: "", area: "", last: undefined as PricePoint | undefined };
    let d = "";
    pts.forEach((p, i) => { d += (i ? "L" : "M") + x(p.t).toFixed(1) + "," + y(p.p).toFixed(1) + (i < pts.length - 1 ? "H" + x(pts[i + 1].t).toFixed(1) : ""); });
    const last = pts[pts.length - 1];
    d += "H" + x(Math.min(head, to)).toFixed(1);
    const area = d + `V${y(0)}H${x(pts[0].t).toFixed(1)}Z`;
    return { l, d, area, last };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [lines, from, to, head, H]);

  const hoverT = hover != null ? from + ((hover - PADL) / (W - PADL - PADR)) * (to - from) : null;
  const ticks = [0.25, 0.5, 0.75];

  return (
    <div className="relative w-full select-none">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        style={{ height }}
        preserveAspectRatio="none"
        onMouseMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          setHover(((e.clientX - r.left) / r.width) * W);
        }}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          {lines.map((l) => (
            <linearGradient key={l.id} id={`g-${l.id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={l.color} stopOpacity=".28" />
              <stop offset="1" stopColor={l.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PADL} x2={W - PADR} y1={y(t)} y2={y(t)} stroke="#1d2530" strokeDasharray={t === 0.5 ? "0" : "3 5"} />
          </g>
        ))}
        {ghosts.map(({ l, d }) => d && <path key={"gh" + l.id} d={d} fill="none" stroke={l.color} strokeOpacity=".13" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />)}
        {paths.map(({ l, d, area }) => (
          <g key={l.id}>
            {l.focus && area && <path d={area} fill={`url(#g-${l.id})`} />}
            {d && <path d={d} fill="none" stroke={l.color} strokeWidth={l.focus ? 2.6 : 1.6} strokeOpacity={l.focus ? 1 : 0.55} strokeDasharray={l.dashed ? "5 5" : l.dotted ? "1.5 4" : undefined} strokeLinecap={l.dotted ? "round" : undefined} vectorEffect="non-scaling-stroke" />}
          </g>
        ))}
        {swings.filter((s) => s.play.t <= head && s.play.t >= from).map((s) => {
          const cx = x(s.play.t), cy = y(s.after);
          const up = s.delta > 0;
          const active = activeSwingId === s.play.id;
          return (
            <g key={s.play.id} className="cursor-pointer" onClick={() => onPickSwing?.(s)}>
              <line x1={cx} x2={cx} y1={y(s.before)} y2={cy} stroke={up ? "#1fe08f" : "#ff4d5e"} strokeWidth={active ? 3 : 2} vectorEffect="non-scaling-stroke" />
              <ellipse cx={cx} cy={cy} rx={(active ? 7 : 5) * sx} ry={active ? 7 : 5} fill={up ? "#1fe08f" : "#ff4d5e"} stroke="#07090c" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </g>
          );
        })}
        {paths.filter(({ l }) => !l.dashed && !l.dotted).map(({ l, last }) => last && (
          <g key={l.id + "end"}>
            <ellipse cx={x(Math.min(head, to))} cy={y(last.p)} rx={(l.focus ? 4.5 : 3) * sx} ry={l.focus ? 4.5 : 3} fill={l.color} />
          </g>
        ))}
        {kalshi.map((k, i) => (
          <g key={"k" + i}>
            <rect x={W - PADR - 4} y={y(k.p) - 1.5} width={8} height={3} fill={k.color} />
          </g>
        ))}
        {cursor != null && cursor < to && <line x1={x(cursor)} x2={x(cursor)} y1={PADT} y2={H - PADB} stroke="#ffb547" strokeOpacity=".6" strokeDasharray="2 4" />}
        {hoverT != null && <line x1={hover!} x2={hover!} y1={PADT} y2={H - PADB} stroke="#8592a0" strokeOpacity=".35" />}
      </svg>
      {ticks.map((t) => (
        <span key={t} className="num pointer-events-none absolute right-0 -translate-y-1/2 text-[10px] text-dim" style={{ top: `${(y(t) / H) * 100}%` }}>{Math.round(t * 100)}¢</span>
      ))}
      {hoverT != null && (
        <div className="pointer-events-none absolute top-1 rounded-md border border-line bg-panel2/95 px-2 py-1 text-[11px] num text-mute" style={{ left: `${Math.min(80, (hover! / W) * 100)}%` }}>
          {new Date(hoverT * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          {lines.map((l) => {
            const pts = l.series.filter((p) => p.t <= hoverT);
            const p = pts.at(-1)?.p;
            return p == null ? null : <div key={l.id} style={{ color: l.color }}>{l.label} {Math.round(p * 100)}¢</div>;
          })}
        </div>
      )}
    </div>
  );
}
