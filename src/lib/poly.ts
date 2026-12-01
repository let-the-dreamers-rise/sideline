// Polymarket CLOB public data: minute price history for a token. Used for sparklines and replay.
import type { PricePoint } from "./types";

export async function priceHistory(tokenId: string, startTs: number, endTs: number): Promise<PricePoint[]> {
  const out: PricePoint[] = [];
  // the endpoint caps the window; page in 6h chunks
  for (let a = startTs; a < endTs; a += 6 * 3600) {
    const b = Math.min(endTs, a + 6 * 3600);
    const url = `https://clob.polymarket.com/prices-history?market=${tokenId}&startTs=${a}&endTs=${b}&fidelity=1`;
    const live = Date.now() / 1000 - b < 3 * 3600;
    const r = await fetch(url, { next: { revalidate: live ? 20 : 86400 } });
    if (!r.ok) continue;
    const j = (await r.json()) as { history?: { t: number; p: number }[] };
    for (const h of j.history ?? []) out.push({ t: h.t, p: h.p });
  }
  out.sort((x, y) => x.t - y.t);
  return out.filter((p, i) => i === 0 || p.t !== out[i - 1].t);
}

export function priceAt(series: PricePoint[], t: number): number | undefined {
  if (!series.length) return undefined;
  let lo = 0, hi = series.length - 1;
  if (t < series[0].t) return series[0].p;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (series[mid].t <= t) lo = mid; else hi = mid - 1;
  }
  return series[lo].p;
}
