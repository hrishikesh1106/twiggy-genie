import type { DynamicToolUIPart } from "ai";

const LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants", get_menu: "Checking the menu", add_to_cart: "Updating your cart",
  view_cart: "Looking at your cart", preview_order: "Preparing your order preview", place_order: "Placing your order",
  track_order: "Tracking your order", cancel_order: "Cancelling your order",
};

function describe(part: DynamicToolUIPart) {
  const out = part.output as any;
  const failed = part.state === "output-error" || out?.isError;
  const data = out?.structuredContent;
  const summary = failed ? (out?.content?.[0]?.text ?? part.errorText)
    : part.state !== "output-available" ? "Not finished"
    : data?.restaurants ? `${data.restaurants.length} restaurants found`
    : data?.dishes ? `${data.dishes.length} safe dishes`
    : data?.order_id ? `Order #${data.order_id}: ${data.status}`
    : data?.items ? `${data.items.length} ${data.items.length === 1 ? "item" : "items"}, total ₹${data.total}` : "Done";
  return { failed, summary };
}

// Shown while Genie works
export function Loader({ tool }: { tool?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-2 text-orange-600">
      <span className="relative grid h-8 w-8 place-items-center">
        <span className="absolute inset-1 animate-ping rounded-full bg-orange-600/30" />
        <span className="animate-spin text-2xl [animation-duration:2s]">✦</span>
      </span>
      <span className="animate-pulse font-medium">{(tool && LABELS[tool]) || "Thinking"}...</span>
    </div>
  );
}

// One plain sentence on what a tool did in this turn
function explain(part: DynamicToolUIPart) {
  const input = (part.input ?? {}) as any;
  const data = (part.output as any)?.structuredContent;
  const { failed, summary } = describe(part);
  if (failed) return `This step didn't go through: ${summary}`;
  if (!data) return "Working on it...";
  switch (part.toolName) {
    case "search_restaurants": return `Searched open restaurants in your city${input.query ? ` for "${input.query}"` : ""}${input.max_price ? ` under ₹${input.max_price} a dish` : ""} and found ${data.restaurants.length}.`;
    case "get_menu": return `Opened the menu of ${data.name}. ${data.dishes.length} dishes are safe for you and ${data.hidden_unsafe_dishes} were hidden.`;
    case "add_to_cart": return `${input.quantity < 0 ? "Removed items from" : "Added to"} your cart. The total is now ₹${data.total}.`;
    case "view_cart": return `Checked your cart. The total is ₹${data.total}.`;
    case "preview_order": return `Prepared a preview for ₹${data.total}. Nothing is ordered until you say yes.`;
    case "place_order": return `Placed order #${data.order_id} for ₹${data.total}.`;
    case "cancel_order": return `Cancelled order #${data.order_id}.`;
    default: return `Checked order #${data.order_id}: ${data.status.replaceAll("_", " ")}.`;
  }
}

// The full menu, printed by code inside Genie's reply so no dish is missed
export function MenuList({ part }: { part: DynamicToolUIPart }) {
  const data = (part.output as any)?.structuredContent;
  if (!data?.dishes) return null;
  return (
    <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
      <p className="mb-1 font-bold">{data.name}</p>
      <ol className="list-inside list-decimal">
        {data.dishes.map((d: any) => (
          <li key={d.dish_id} className="border-b border-sand py-1.5 last:border-0">
            {d.name} <span className="font-semibold">₹{d.price}</span>{" "}
            <span className="text-xs text-gray-500">spice {d.spice_level}/5 · ★ {d.rating}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Always visible: one row per tool call; click a row for a short explanation
export function ToolTrace({ parts }: { parts: DynamicToolUIPart[] }) {
  return (
    <div className="flex w-fit max-w-full flex-col gap-1.5 rounded-xl border border-sand bg-white px-3 py-2 text-sm">
      {parts.map((p) => {
        const { failed, summary } = describe(p);
        const running = p.state === "input-streaming" || p.state === "input-available";
        return (
          <details key={p.toolCallId}>
            <summary className="cursor-pointer">
              <span className={running ? "animate-pulse text-orange-600" : failed ? "text-red-600" : "text-green-700"}>{running ? "●" : failed ? "✗" : "✓"}</span>{" "}
              <code className="rounded bg-sand px-1.5 text-xs">{p.toolName}</code>{" "}
              <span className="text-gray-500">{running ? "Working..." : summary}</span>
            </summary>
            <p className="mt-1 max-w-md pl-4 text-gray-600">{explain(p)}</p>
          </details>
        );
      })}
    </div>
  );
}
