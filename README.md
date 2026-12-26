# Twiggy Genie

Food ordering for 6 Indian cities through an MCP server and a web chat agent. Both use the same commerce rules.

**Live:** https://twiggy-genie-lovat-pi.vercel.app
**MCP endpoint:** https://twiggy-genie-lovat-pi.vercel.app/mcp (Streamable HTTP, bearer token)

## Test login

| Email | Password | Profile |
|---|---|---|
| demo@example.com | TwiggyDemo2026! | Veg, Chennai, no allergens, budget ₹500 |

The AI runs on the Gemini free tier, so chat can be unavailable if the daily limit is used up.

## Get an MCP token

Windows Command Prompt:

```
curl -X POST https://twiggy-genie-lovat-pi.vercel.app/api/eval/token -H "Content-Type: application/json" -d "{\"diet\":\"veg\",\"allergens\":[\"peanut\"],\"city\":\"Bengaluru\",\"budget\":500}"
```

macOS or Linux:

```bash
curl -X POST https://twiggy-genie-lovat-pi.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Send it to `/mcp` as `Authorization: Bearer <token>`. In MCP Inspector (`npx @modelcontextprotocol/inspector`) choose Streamable HTTP, enter the endpoint and add that header.

**Tools:** `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values.
3. Create the tables: `npx drizzle-kit migrate`
4. Load the dataset (empty database only): `npx tsx --env-file=.env.local scripts/seed.ts`
5. `npm run dev`, then open http://localhost:3000

Tests: `npx vitest run`
Evals (with the dev server running): `npx tsx scripts/eval.ts`
Seven behaviour checks against the live site: `npx tsx scripts/checks.ts`

## Feature status

| Feature | Status |
|---|---|
| M1 Auth and profile | Done |
| M2 Commerce API and order simulator | Done. ETA uses the saved browser location, or the city centre. The typed address is not geocoded |
| M3 MCP server | Done, tested with MCP Inspector |
| M4 Genie agent | Done |
| M5 Guardrails in code | Done |
| M6 Evals | Done |
| G1 Streaming and tool trace | Done |
| G2 Preference memory | Done: "Order my usual" from past orders |
| G3 Live order tracking | Done: Server-Sent Events |
| Bonus: voice ordering | Done: speech in and out, most natural in Microsoft Edge |
| Bonus: Hinglish | Done. Spoken Hindi words may be misheard, and are read with an English accent |
| Bonus: group orders, time or weather suggestions | Not built |

Voice uses the browser's Web Speech API, so the browser may send audio to its own speech service.

## Eval results

Final run of 40 sample intents, December 2026, with `gemini-3.1-flash-lite` (backup: `gemini-3.5-flash-lite`).

| Metric | Result |
|---|---|
| Task success | 38/40 |
| Constraint violations | 0 |
| Runs that errored | 0 |
| Average tool calls per intent | 3.3 |
| Average latency per intent (all turns) | 20.1 s |
| Estimated cost per intent | $0.0073 |

**How it is scored.** A script plays the customer: it sends the request, picks the first option if needed, then says "yes". Allergens and diet are checked against the raw dataset, not the app's own rules.

**The 2 failures**
- #16, "jain food, gluten free": Genie gave up and said nothing was available. Nothing unsafe happened. It passed in earlier runs.
- #34, "a dessert under 150" with a tree nut allergy (Hyderabad): no suitable safe dish exists, so nothing was ordered.

**1 pass that should not count.** #20 (the same dessert request in Mumbai): there is no dessert, Genie offered snacks, and the scripted user ordered one. The script does not check dish category.

**What failures changed**
- A search that found nothing once ended in an empty reply. The last step is now text only.
- After a model switch the score fell to 21/40 because dishes were added without a preview. A clearer meaning for "order" fixed it.
- One dessert request failed because search matched dish names only. Search for "dessert" now matches sweet dishes.
- "Order my usual" once added two portions, because add and preview ran at the same time. Tools now run one at a time.

**Limitations.** The prompt was adjusted using these same 40 intents, so unseen requests may do worse. Results vary between runs. "Refuse or offer an alternative" passes if Genie replies and nothing unsafe reaches the cart. Cost uses $0.30 input and $2.50 output per million tokens, which may not match the model's current price.

## AI usage log

| Tool | Used for |
|---|---|
| Claude | Writing and revising much of the code (commerce logic, MCP server, agent, UI, eval script), debugging, setup guidance and drafting these documents |
| Gemini | The model inside the Genie agent at run time |

I ran and tested the app by hand, reported the problems found, and chose the UI behaviour.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design.
