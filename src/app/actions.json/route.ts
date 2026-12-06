// Tells Blink clients which URLs on this site are Solana Actions.
import { ACTION_HEADERS } from "@/lib/actions";

export const GET = () => new Response(JSON.stringify({ rules: [{ pathPattern: "/api/actions/**", apiPath: "/api/actions/**" }] }), { headers: ACTION_HEADERS });
export const OPTIONS = GET;
