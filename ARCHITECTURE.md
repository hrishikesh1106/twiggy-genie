# Architecture

## Diagram

```mermaid
flowchart LR
  B["💬 Genie web chat<br/>text and voice"]:::ui -->|session cookie| C["🤖 Agent<br/>/api/chat"]:::agent
  C -->|prompt and tool calls| G["✨ Gemini"]:::ai
  C -->|bearer token| M["🔌 MCP server<br/>/mcp, 8 tools"]:::mcp
  X["🧩 MCP clients"]:::ui -->|bearer token| M
  M --> L["🛡️ Commerce logic<br/>and guardrails"]:::core
  R["🌐 REST API"]:::mcp --> L
  L --> D[("🗄️ Neon Postgres")]:::db
  L -.->|order status over SSE| B

  classDef ui fill:#FFE8DC,stroke:#FC641E,color:#25201E
  classDef agent fill:#FC641E,stroke:#C24A10,color:#ffffff
  classDef ai fill:#EDE4FF,stroke:#7C4DFF,color:#25201E
  classDef mcp fill:#E0F0FF,stroke:#1E88E5,color:#25201E
  classDef core fill:#E3F6E5,stroke:#2E7D32,color:#25201E
  classDef db fill:#FFF4CC,stroke:#C79100,color:#25201E
```

Next.js on Vercel, Drizzle ORM, MCP TypeScript SDK, Vercel AI SDK. The web agent is an ordinary client of `/mcp`, so it and outside assistants follow the same rules.

## Data model

| Table | Holds |
|---|---|
| `users` | Login, city and location, diet, allergens, budget |
| `restaurants` | Catalogue, open flag, untrusted description |
| `dishes` | Price, diet flags, allergens, spice, prep time |
| `cart_items` | One row per user and dish |
| `confirmations` | Snapshot of a previewed cart, expiry, used time |
| `orders` | Items, total, placed and cancelled times; one per confirmation |

## Guardrails in code

- Unsafe dishes are hidden from search and menus, refused on add, and rechecked at preview and order.
- `place_order` needs a confirmation id that is unused, unexpired (10 minutes), owned by the user and matching the current cart.
- Totals above ₹2000 need `confirm_high_value`.
- Restaurant descriptions, where the injections are, are never sent to the model.
- In the web agent, `place_order` is blocked unless the user replied "yes" after seeing that preview. The high-value flag is set only after a second "yes".
- In the web agent, another restaurant's items clear the cart only after the user agrees.
- Code picks the newest preview id, and a failed order is never shown as placed.
- Tool calls run one at a time, so a preview cannot run before an add has finished.

## Other features

- **Live tracking:** `/api/orders/[id]/stream` pushes status changes with Server-Sent Events. Updates go one way, so a WebSocket is not needed.
- **Usual order:** the dish in most of the last 20 uncancelled orders, offered only if still safe, open and in the user's city.
- **Voice and Hinglish:** speech becomes ordinary chat text, so a spoken "yes" passes the same check.

## Asking or acting

Genie asks one question when it cannot tell what food is wanted. "Add" changes the cart, "order" also shows a preview, and nothing is ordered without "yes". The first two are prompt instructions; the last is enforced in code.

## Trade-offs and limits

- **Confirmation in code, not the prompt:** a model can ignore an instruction but cannot pass a server check.
- **External MCP clients:** the server cannot see their chat, so waiting for "yes" and the second high-value confirmation depend on the client. The confirmation id is still required.
- **Chat history comes from the browser:** a user could forge their own "yes", which affects only their own orders.
- **Stateless MCP:** a new server per request suits serverless hosting.
- **Order status from timestamps:** no background worker; stages are compressed to 8 minutes for the demo.
- **Delivery ETA:** straight-line distance at 20 km/h from the saved location (used if within 50 km of the city), else the city centre.
- **One restaurant per cart:** one delivery and one ETA per order.
- **Order placement is not one database transaction:** a failure after claiming the id means previewing again.
- **Model fallback:** quota, busy or 20 seconds of silence moves the request to a second Gemini model.
- **Short memory after ordering:** the model no longer sees earlier chat once an order is placed, so it cannot mistake ordered dishes for cart items.
- **Desserts found by name:** the dataset has no category column.
- **Not built:** rate limiting, token revocation (tokens last 60 days).

## Next

Move more behaviour from prompt instructions into code, add dish categories, and geocode the typed address.
