import GameBoard from "@/components/GameBoard";
import { Nav, Footer } from "@/components/Chrome";

export default async function GamePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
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
