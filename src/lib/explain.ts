// One plain-English line per swing. Claude via Vercel AI Gateway when available; deterministic fallback otherwise.

interface ExplainInput {
  game: string;
  score: string;
  clock: string;
  play: string;
  holdings: { label: string; side: "YES" | "NO"; contracts: number; before: number; after: number }[];
}

// Last gateway failure, for the health probe only (no secrets: status code and the gateway's short error text).
export let lastGatewayError: string | null = null;

export async function claudeLine(input: ExplainInput, oidc?: string | null): Promise<string | null> {
  // On Vercel the OIDC token arrives per request (x-vercel-oidc-token); locally it can come from env.
  const key = process.env.AI_GATEWAY_API_KEY || oidc || process.env.VERCEL_OIDC_TOKEN;
  if (!key) return null;
  const net = input.holdings.reduce((a, h) => {
    const b = h.side === "YES" ? h.before : 1 - h.before;
    const c = h.side === "YES" ? h.after : 1 - h.after;
    return a + (c - b) * h.contracts;
  }, 0);
  const body = {
    model: process.env.SIDELINE_MODEL || "anthropic/claude-haiku-4.5",
    max_tokens: 90,
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content:
          "You are Sideline, a calm sports-trading co-pilot. In ONE sentence under 32 words, tell the fan what the play just did to their money. Name the play plainly (no jargon), say each position's move in % and the net dollar change. Never advise buying or selling. No emojis, no hype.",
      },
      {
        role: "user",
        content: JSON.stringify({ ...input, netUsd: Number(net.toFixed(2)) }),
      },
    ],
  };
  try {
    const r = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) {
      lastGatewayError = `${r.status} ${(await r.text().catch(() => "")).slice(0, 300)}`;
      return null;
    }
    lastGatewayError = null;
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const t = j.choices?.[0]?.message?.content?.trim();
    return t || null;
  } catch (e) {
    lastGatewayError = String(e).slice(0, 200);
    return null;
  }
}
