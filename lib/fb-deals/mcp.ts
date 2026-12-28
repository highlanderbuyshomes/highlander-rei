import { BRAND } from "./model";
import { dealFor, dealsFor, inquiriesFor, markPosted, payloadFor, reportInquiry, type DealFilter } from "./grok-ops";

// Highlander's Grok connector: a small MCP server (JSON-RPC over HTTP, stateless, JSON replies).
// Grok adds it as a custom connector with just a URL: https://highlanderrei.com/api/mcp/<GROK_API_SECRET>.

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const INSTRUCTIONS = `You're connected to Highlander REI, ${BRAND.name}'s deal desk (${BRAND.brokerage}).
Deals here are homes Steven packaged for Facebook after the listing agent said it's okay to share them.
- Only post deals from list_deals. Each has a graphic (graphicUrl), a caption and where to post.
- Post the caption exactly as given. It ends with "Listing courtesy of <agent> with <brokerage>": that line must stay in every post, word for word, even if you shorten the rest.
- After each post, call mark_posted with the group's name and the post's link.
- Never give the street address in comments; give the area and ask buyers to text ${BRAND.phone} or leave their number.
- Report every comment and message with report_inquiry, including any phone or email they share.`;

type Tool = { name: string; description: string; inputSchema: Record<string, unknown>; annotations?: Record<string, unknown> };

export const TOOLS: Tool[] = [
  {
    name: "list_deals",
    description: "Deals ready for Facebook. status: queued (sent to you to post, default), waiting (agent said yes, Steven hasn't queued it), posted, or all.",
    inputSchema: { type: "object", properties: { status: { type: "string", enum: ["queued", "waiting", "posted", "all"] } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_deal",
    description: "One deal: graphic link, caption, where to post, numbers, and the groups it's already in.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "mark_posted",
    description: "Log a post: the deal went up in a Facebook group (or the Page). Call once per group. Send again later with reach to update it.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Deal id" },
        group: { type: "string", description: "The group's name, or 'Page'" },
        post_url: { type: "string", description: "https link to the post" },
        reach: { type: "number", description: "People reached so far" },
      },
      required: ["id"],
    },
  },
  {
    name: "report_inquiry",
    description: "A buyer commented on or messaged about a deal post. Include their phone/email if they gave one, and what you replied.",
    inputSchema: {
      type: "object",
      properties: {
        deal_id: { type: "string" },
        name: { type: "string" },
        kind: { type: "string", enum: ["comment", "message"] },
        source: { type: "string", description: "The group's name, the Page, or Messenger" },
        text: { type: "string", description: "What they said" },
        reply: { type: "string", description: "What you replied, if you did" },
        phone: { type: "string" },
        email: { type: "string" },
      },
      required: ["deal_id", "text"],
    },
  },
  {
    name: "list_inquiries",
    description: "Buyer comments, messages and texts on deal posts, newest first. status: new (nobody answered yet, default) or all.",
    inputSchema: { type: "object", properties: { status: { type: "string", enum: ["new", "all"] } } },
    annotations: { readOnlyHint: true },
  },
];

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const text = (v: unknown, isError = false) => ({ content: [{ type: "text", text: typeof v === "string" ? v : JSON.stringify(v, null, 2) }], ...(isError ? { isError: true } : {}) });
const s = (v: unknown) => (typeof v === "string" ? v : undefined);

async function callTool(name: string, a: Record<string, unknown>, origin: string) {
  switch (name) {
    case "list_deals": {
      const st = s(a.status);
      const filter: DealFilter = st === "waiting" || st === "posted" || st === "all" ? st : "queued";
      const deals = await dealsFor(filter, origin);
      return text(deals.length ? { deals } : `No ${filter === "all" ? "" : filter + " "}deals right now.`);
    }
    case "get_deal": {
      const d = await dealFor(s(a.id) ?? "", origin);
      return d ? text(d) : text("No such deal (or the listing agent hasn't okayed it).", true);
    }
    case "mark_posted": {
      const r = await markPosted(s(a.id) ?? "", { group: a.group, postUrl: a.post_url, reach: a.reach });
      return "error" in r ? text(r.error, true) : text({ ok: true, deal: payloadFor(r.deal, origin), groupPosts: r.deal.groupPosts ?? [] });
    }
    case "report_inquiry": {
      const r = await reportInquiry({ dealId: a.deal_id, name: a.name, kind: a.kind, source: a.source, text: a.text, reply: a.reply, phone: a.phone, email: a.email });
      return "error" in r ? text(r.error, true) : text({ ok: true, id: r.inquiry.id });
    }
    case "list_inquiries": {
      const list = await inquiriesFor(s(a.status) === "all" ? "all" : "new");
      return text(list.length ? { inquiries: list.map((i) => ({ ...i, contactId: undefined })) } : "No new inquiries.");
    }
  }
  return null;
}

/** One JSON-RPC message → its reply, or null for a notification (no reply). */
export async function handleRpc(m: Rpc, origin: string) {
  const isNote = m.id === undefined || m.id === null;
  switch (m.method) {
    case "initialize": {
      const asked = s(m.params?.protocolVersion);
      return ok(m.id, {
        protocolVersion: asked && SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "highlander-rei", title: "Highlander REI deals", version: "1.0.0" },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok(m.id, {});
    case "tools/list":
      return ok(m.id, { tools: TOOLS });
    case "tools/call": {
      const name = s(m.params?.name) ?? "";
      const args = (m.params?.arguments ?? {}) as Record<string, unknown>;
      try {
        const r = await callTool(name, args, origin);
        return r ? ok(m.id, r) : fail(m.id, -32602, `Unknown tool: ${name}`);
      } catch (e) {
        return ok(m.id, text(e instanceof Error ? e.message.slice(0, 200) : "Something went wrong.", true));
      }
    }
  }
  if (isNote) return null;
  return fail(m.id, -32601, `Method not found: ${m.method ?? ""}`);
}
