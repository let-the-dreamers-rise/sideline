import { NextResponse } from "next/server";
import { claudeLine, lastGatewayError } from "@/lib/explain";

export const dynamic = "force-dynamic";

const memo = new Map<string, string | null>();

export async function POST(req: Request) {
  const body = await req.json();
  const key = JSON.stringify(body);
  if (memo.has(key)) return NextResponse.json({ line: memo.get(key) });
  const line = await claudeLine(body, req.headers.get("x-vercel-oidc-token"));
  if (memo.size > 2000) memo.clear();
  if (line) memo.set(key, line);
  return NextResponse.json({ line });
}

// Health probe: does the Claude line work in this deployment? Fixed sample from a real game (Coventry v Ipswich, 42').
export async function GET(req: Request) {
  const t0 = Date.now();
  const line = await claudeLine(
    {
      game: "Coventry City v Ipswich Town",
      score: "1-0",
      clock: "42'",
      play: "Goal Coventry City",
      holdings: [{ label: "Coventry City", side: "YES", before: 0.415, after: 0.62, contracts: 241 }],
    },
    req.headers.get("x-vercel-oidc-token"),
  );
  return NextResponse.json({
    claude: Boolean(line),
    line,
    ms: Date.now() - t0,
    error: line ? null : lastGatewayError,
    auth: process.env.AI_GATEWAY_API_KEY ? "key" : req.headers.get("x-vercel-oidc-token") ? "oidc-header" : process.env.VERCEL_OIDC_TOKEN ? "oidc-env" : "none",
  });
}
