import GameBoard from "@/components/GameBoard";
import { Nav, Footer } from "@/components/Chrome";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <Nav />
      <GameBoard eventId={decodeURIComponent(id)} />
      <Footer />
    </main>
  );
}
