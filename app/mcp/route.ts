import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { getUser } from "@/lib/auth";
import { createMcpServer } from "@/lib/mcp";

// Stateless: a fresh server per request, so it works on serverless hosting
export async function POST(req: Request) {
  // Bearer only (no cookies), so other websites cannot call this as the user
  const user = req.headers.has("authorization") ? await getUser(req) : null;
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await createMcpServer(user).connect(transport);
  return transport.handleRequest(req);
}

const notAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export async function GET() { return notAllowed(); }
export async function DELETE() { return notAllowed(); }
