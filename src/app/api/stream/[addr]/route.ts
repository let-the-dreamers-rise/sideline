// Live position stream: the server holds a Solana RPC websocket (programSubscribe on the Jupiter prediction
// program, filtered to this wallet's position accounts) and relays each change to the browser as Server-Sent Events.
// Public RPC rejects browser origins, so the socket lives here. Each stream runs ~55 s; EventSource reconnects on its own.
import { PREDICTION_PROGRAM, POSITION_SIZE, OWNER_OFFSET } from "@/lib/chain";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RPC_WS = (process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_RPC_URL || "https://api.mainnet-beta.solana.com").replace(/^http/, "ws");

export async function GET(req: Request, { params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return new Response("bad address", { status: 400 });
  const enc = new TextEncoder();
  let ws: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ping: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    start(ctl) {
      let done = false;
      const send = (event: string, data: unknown) => { if (!done) ctl.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); };
      const end = () => { if (done) return; done = true; clearTimeout(timer); clearInterval(ping); try { ws?.close(); } catch {} try { ctl.close(); } catch {} };
      ctl.enqueue(enc.encode("retry: 1500\n\n"));
      ws = new WebSocket(RPC_WS);
      ws.onopen = () => ws?.send(JSON.stringify({
        jsonrpc: "2.0", id: 1, method: "programSubscribe",
        params: [PREDICTION_PROGRAM, { encoding: "base64", commitment: "confirmed", filters: [{ dataSize: POSITION_SIZE }, { memcmp: { offset: OWNER_OFFSET, bytes: addr } }] }],
      }));
      ws.onmessage = (m) => {
        let j: { id?: number; result?: unknown; error?: { message?: string }; method?: string; params?: { result?: { context?: { slot?: number }; value?: { pubkey?: string } } } };
        try { j = JSON.parse(String(m.data)); } catch { return; }
        if (j.id === 1) { if (typeof j.result === "number") send("live", { program: PREDICTION_PROGRAM }); else { send("down", { error: j.error?.message }); end(); } return; }
        if (j.method === "programNotification") send("change", { slot: j.params?.result?.context?.slot, account: j.params?.result?.value?.pubkey });
      };
      ws.onerror = () => { send("down", {}); end(); };
      ws.onclose = () => end();
      ping = setInterval(() => ctl.enqueue(enc.encode(": ping\n\n")), 15000);
      timer = setTimeout(end, 55000);
      req.signal.addEventListener("abort", end);
    },
    cancel() { clearTimeout(timer); clearInterval(ping); try { ws?.close(); } catch {} },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", connection: "keep-alive" } });
}
