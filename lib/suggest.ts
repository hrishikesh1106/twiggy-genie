import type { UIMessage } from "ai";

export type Suggestion = { label: string; send: string };
const same = (...texts: string[]): Suggestion[] => texts.map((t) => ({ label: t, send: t }));

// Picks follow-ups from what Genie's tools just did (no extra AI call, so no extra cost)
export function suggest(reply: UIMessage): Suggestion[] {
  const tools = reply.parts.flatMap((p) => (p.type === "dynamic-tool" ? [{ name: p.toolName, out: p.output as any }] : []));
  const ok = (name: string) => tools.findLast((t) => t.name === name && t.out && !t.out.isError)?.out.structuredContent;

  if (ok("place_order")) return same("Track my order", "Cancel my order");

  const preview = ok("preview_order");
  if (preview) return [
    { label: "Yes, place the order", send: "yes" },
    ...same("Remove everything from my cart"),
  ];

  if (JSON.stringify(tools).includes("Cart has items from")) return [
    { label: "Yes, switch restaurant", send: "yes" },
    { label: "Keep my cart", send: "No, keep my cart" },
  ];

  const cart = ok("add_to_cart");
    if (cart?.items.length) return same("Place my order", ...(cart.items.length === 1 && cart.items[0].quantity === 1 ? ["Make it two"] : []), "Remove everything from my cart");

  const menu = ok("get_menu");
  if (menu?.dishes.length) return same(...menu.dishes.slice(0, 3).map((d: any) => `Add ${d.name} from ${menu.name}`));

  const found = ok("search_restaurants")?.restaurants;
  if (found?.length) return [
    ...found.slice(0, 2).map((r: any) => ({ label: `Add ${r.dishes[0].name}`, send: `Add ${r.dishes[0].name} from ${r.name}` })),
    ...same(`View ${found[0].name} menu`),
  ];

  return same("Popular near me", "Healthy options", "Something spicy under ₹300");
}
