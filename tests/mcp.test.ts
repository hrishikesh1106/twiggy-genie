import { readFileSync, readdirSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { expect, it, vi } from "vitest";

vi.mock("@/db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const client = new PGlite();
  for (const f of readdirSync("drizzle").filter((f) => f.endsWith(".sql"))) {
    await client.exec(readFileSync(`drizzle/${f}`, "utf8"));
  }
  return { db: drizzle(client) };
});

import { POST as evalToken } from "@/app/api/eval/token/route";
import { POST as mcp } from "@/app/mcp/route";

it("serves all tools to an authenticated MCP client", async () => {
  process.env.JWT_SECRET = "test-secret-test-secret-test-secret";
  const res = await evalToken(new Request("http://x", { method: "POST", body: JSON.stringify({ diet: "veg", city: "Chennai" }) }));
  const { token } = await res.json();

  expect((await mcp(new Request("http://x/mcp", { method: "POST" }))).status).toBe(401);

  const client = new Client({ name: "test", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL("http://x/mcp"), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
    fetch: async (url, init) => mcp(new Request(url, init)),
  }));
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(["add_to_cart", "cancel_order", "get_menu", "place_order", "preview_order", "search_restaurants", "track_order", "view_cart"]);

  const cart = await client.callTool({ name: "view_cart", arguments: {} });
  expect(cart.structuredContent).toMatchObject({ total: 0 });
  const bad = await client.callTool({ name: "place_order", arguments: { confirmation_id: "fake" } });
  expect(bad.isError).toBe(true);
});
