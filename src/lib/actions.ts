// Solana Actions (Blinks) plumbing: the headers every wallet and Blink client expects.
export const SOLANA_MAINNET = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
export const ACTION_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Action-Version, X-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": SOLANA_MAINNET,
  "Content-Type": "application/json",
};
export const actionJson = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: ACTION_HEADERS });
export const actionError = (message: string, status = 400) => actionJson({ message }, status);

/** Link that opens the exit as a Blink in any Actions-aware wallet or on dial.to. */
export function blinkUrl(origin: string, owner: string, positionPubkey: string) {
  const action = `${origin}/api/actions/exit?owner=${owner}&position=${positionPubkey}`;
  return `https://dial.to/?action=${encodeURIComponent("solana-action:" + action)}`;
}
