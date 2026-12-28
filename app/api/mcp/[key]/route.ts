import { grokKeyOk, originOf } from "@/lib/fb-deals/grok-auth";
import { handleRpc } from "@/lib/fb-deals/mcp";

// Grok's custom connector (grok.com → Connectors → New Connector → Custom):
//   https://highlanderrei.com/api/mcp/<GROK_API_SECRET>
// The secret in the URL is the password: change GROK_API_SECRET in Vercel to cut Grok off.
// Stateless MCP over HTTP: each POST is one JSON-RPC message (or a batch), answered as JSON.

const denied = () => Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "unauthorized" } }, { status: 401 });

export async function POST(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  if (!process.env.GROK_API_SECRET) return Response.json({ error: "GROK_API_SECRET isn't set" }, { status: 503 });
  if (!grokKeyOk(key)) return denied();
  const body = await req.json().catch(() => undefined);
  if (body === undefined) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  const origin = originOf(req);
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handleRpc(m, origin)))).filter(Boolean);
    return out.length ? Response.json(out) : new Response(null, { status: 202 });
  }
  const out = await handleRpc(body, origin);
  return out ? Response.json(out) : new Response(null, { status: 202 });
}

// No server-sent stream and no sessions: Grok falls back to plain POSTs.
export async function GET(_req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  if (!grokKeyOk(key)) return denied();
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
