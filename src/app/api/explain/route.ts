import { NextResponse } from "next/server";
import { claudeLine } from "@/lib/explain";

export const dynamic = "force-dynamic";

const memo = new Map<string, string | null>();

export async function POST(req: Request) {
  const body = await req.json();
  const key = JSON.stringify(body);
  if (memo.has(key)) return NextResponse.json({ line: memo.get(key) });
  const line = await claudeLine(body);
  if (memo.size > 2000) memo.clear();
  memo.set(key, line);
  return NextResponse.json({ line });
}
