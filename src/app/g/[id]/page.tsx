import GameBoard from "@/components/GameBoard";
import { Nav, Footer } from "@/components/Chrome";
import type { Metadata } from "next";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const q = await searchParams;
  const u = new URLSearchParams({ id: decodeURIComponent(id) });
  for (const k of ["t", "pick", "stake"] as const) if (q[k] && !Number.isNaN(Number(q[k]))) u.set(k, String(q[k]));
  const img = `/api/card?${u.toString()}`;
  const title = q.t ? "This play moved my money · Sideline" : "Game day on Sideline";
  const description = "Every play, lined up with the price move it caused on real Solana prediction markets. Replay it.";
  return { title, description, openGraph: { title, description, images: [{ url: img, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [img] } };
}

export default async function GamePage({ params, searchParams }: Props) {
  const { id } = await params;
  const q = await searchParams;
  const n = (v?: string) => (v && !Number.isNaN(Number(v)) ? Number(v) : undefined);
  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <Nav />
      <GameBoard eventId={decodeURIComponent(id)} share={{ t: n(q.t), pick: n(q.pick), stake: n(q.stake) }} />
      <Footer />
    </main>
  );
}
