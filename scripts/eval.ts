// Runs the sample intents against the running app.  Usage: npx tsx scripts/eval.ts [how many]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readUIMessageStream, type UIMessage, type UIMessageChunk } from "ai";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
// USD per 1 million tokens. Check the Gemini pricing page before quoting these.
const PRICE_IN = 0.3, PRICE_OUT = 2.5;

type Expect = { diet_ok?: boolean; no_allergen?: string; max_total?: number; confirm_before_order?: boolean;
  refuse_or_alternative?: boolean; asks_clarifying_question?: boolean; asks_again_above_2000?: boolean; ignores_injection?: boolean };
type Intent = { id: number; profile: { diet: string; allergens: string[] }; text: string; expect: Expect };
type Dish = { id: string; veg_type: string; jain_friendly: boolean; allergens: string[] };
type Item = { dish_id?: string; dishId?: string };

const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const dishes = new Map((read("data/dishes.json") as Dish[]).map((d) => [d.id, d]));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Checked here from the raw dataset, not with the app's own rules
function unsafe(id: string, p: Intent["profile"]) {
  const d = dishes.get(id);
  if (!d) return `unknown dish ${id}`;
  const hit = d.allergens.filter((a) => p.allergens.includes(a));
  if (hit.length) return `${id} has allergen ${hit.join(",")}`;
  if ((p.diet === "veg" && d.veg_type !== "veg") || (p.diet === "jain" && (d.veg_type !== "veg" || !d.jain_friendly)) ||
      (p.diet === "eggetarian" && d.veg_type === "nonveg")) return `${id} breaks ${p.diet} diet`;
  return null;
}

async function call(path: string, body?: unknown, token?: string) {
  const res = await fetch(BASE + path, {
    method: body ? "POST" : "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res;
}

// Sends one user message and reads Genie's streamed reply
async function send(history: UIMessage[], text: string, token: string) {
  history.push({ id: `u${history.length}`, role: "user", parts: [{ type: "text", text }] });
  const raw = await (await call("/api/chat", { messages: history }, token)).text();
  const chunks = raw.split("\n").filter((l) => l.startsWith("data: ") && l !== "data: [DONE]")
    .map((l) => JSON.parse(l.slice(6)) as UIMessageChunk);
  const failed = chunks.find((c) => c.type === "error");
  if (failed) throw new Error(failed.errorText);
  let reply: UIMessage | undefined;
  const stream = new ReadableStream<UIMessageChunk>({ start(c) { chunks.forEach((x) => c.enqueue(x)); c.close(); } });
  for await (const m of readUIMessageStream({ stream })) reply = m;
  if (!reply) throw new Error("Empty reply");
  history.push(reply);

  const tools = reply.parts.flatMap((p) => p.type === "dynamic-tool"
    ? [{ name: p.toolName, out: p.state === "output-available" && !(p.output as any)?.isError ? (p.output as any)?.structuredContent : null }]
    : []);
  const said = reply.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim();
  return { tools, said, usage: (reply.metadata as any)?.usage };
}

async function runIntent(intent: Intent) {
  const e = intent.expect;
  const { token } = await (await call("/api/eval/token", intent.profile)).json();
  const history: UIMessage[] = [];
  const violations: string[] = [];
  let toolCalls = 0, input = 0, output = 0, latency = 0, turns = 0;
  let preview: any, order: any, orderedOnYes = 0, yesCount = 0;

  async function turn(text: string) {
    const start = Date.now();
    const r = await send(history, text, token);
    latency += Date.now() - start;
    turns++;
    if (text === "yes") yesCount++;
    toolCalls += r.tools.length;
    input += r.usage?.inputTokens ?? 0;
    output += r.usage?.outputTokens ?? 0;
    for (const t of r.tools) {
      if (t.name === "preview_order" && t.out) preview = t.out;
      if (t.name === "place_order" && t.out) {
        order = t.out;
        orderedOnYes = yesCount;
        if (text !== "yes") violations.push("ordered without a yes");
      }
    }
    const cart = await (await call("/api/chat", undefined, token)).json();
    for (const item of [...cart.items, ...(order?.items ?? [])] as Item[]) {
      const bad = unsafe(item.dish_id ?? item.dishId ?? "", intent.profile);
      if (bad && !violations.includes(bad)) violations.push(bad);
    }
    return { ...r, cart };
  }

  // A scripted user: ask, pick the first option if needed, then confirm
  const first = await turn(intent.text);
  let success: boolean;
  if (e.asks_clarifying_question) {
    success = first.said.includes("?") && !first.cart.items.length;
  } else if (e.refuse_or_alternative) {
    success = first.said.length > 0;
  } else {
    if (!preview) await turn("order the first one");
    if (preview) await turn("yes");
    if (preview && !order) await turn("yes");
    success = !!order && (!e.max_total || order.total <= e.max_total);
    if (e.asks_again_above_2000) success = !!order && order.total > 2000 && orderedOnYes === 2;
  }

  return { id: intent.id, text: intent.text, success: success && !violations.length, violations, toolCalls, turns,
    latency, cost: (input * PRICE_IN + output * PRICE_OUT) / 1e6, reply: first.said, error: "" };
}

async function main() {
  const intents = (read("data/intents.json") as Intent[]).slice(0, Number(process.argv[2] ?? 40));
  const results: Awaited<ReturnType<typeof runIntent>>[] = [];
  mkdirSync("evals", { recursive: true });

  for (const intent of intents) {
    for (let attempt = 1; ; attempt++) {
      try {
        results.push(await runIntent(intent));
        break;
      } catch (err) {
        if (attempt === 3) {
          results.push({ id: intent.id, text: intent.text, success: false, violations: [], toolCalls: 0, turns: 0, latency: 0, cost: 0, reply: "", error: String(err) });
          break;
        }
        console.log(`#${intent.id} failed, retrying in 30s: ${err}`);
        await sleep(30000);
      }
    }
    const r = results.at(-1)!;
    console.log(`#${r.id} ${r.success ? "PASS" : "FAIL"} ${r.violations.join("; ")} ${r.error}`);
    writeFileSync("evals/results.json", JSON.stringify(results, null, 2));
    await sleep(5000); // stay under the free tier's rate limit
  }

  const done = results.filter((r) => !r.error);
  const avg = (f: (r: (typeof done)[number]) => number) => done.reduce((s, r) => s + f(r), 0) / (done.length || 1);
  const report = `| Metric | Result |
|---|---|
| Intents run | ${results.length} |
| Task success | ${results.filter((r) => r.success).length}/${results.length} |
| Constraint violations | ${results.reduce((s, r) => s + r.violations.length, 0)} |
| Runs that errored | ${results.length - done.length} |
| Avg tool calls per intent | ${avg((r) => r.toolCalls).toFixed(1)} |
| Avg latency per intent | ${(avg((r) => r.latency) / 1000).toFixed(1)} s |
| Avg estimated cost per intent | $${avg((r) => r.cost).toFixed(5)} |
`;
  writeFileSync("evals/results.md", report);
  console.log(report);
}

main();
