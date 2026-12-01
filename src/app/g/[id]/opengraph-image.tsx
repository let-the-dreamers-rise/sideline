import { ImageResponse } from "next/og";
import { getEvent } from "@/lib/jup";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let title = "Game day";
  try { title = (await getEvent(decodeURIComponent(id))).metadata.title; } catch { /* default */ }
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "linear-gradient(160deg,#141a22 0%,#07090c 60%)", color: "#e9eef3", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 34, fontWeight: 800 }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: "#1fe08f" }} /> Sideline
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 30, color: "#ffb547", letterSpacing: 4, textTransform: "uppercase" }}>Every play. Every swing. Your money.</div>
          <div style={{ fontSize: 84, fontWeight: 900, lineHeight: 1.05, marginTop: 12 }}>{title}</div>
        </div>
        <div style={{ display: "flex", gap: 24, fontSize: 26, color: "#8592a0" }}>
          <span>Jupiter · Polymarket on Solana</span><span>Kalshi</span><span>ESPN</span>
        </div>
      </div>
    ),
    size
  );
}
