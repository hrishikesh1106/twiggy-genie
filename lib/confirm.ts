import type { UIMessage } from "ai";

const YES = /^((yes|y|yeah|yep|haan|confirm)( please)?([, ]+(place|confirm)( (it|the order))?)?|place (it|the order)|go ahead)[.! ]*$/i;

const textOf = (m: UIMessage) => m.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim();

// How many times the user said yes after seeing this preview. 0 = not allowed to order
export function approvals(messages: UIMessage[], confirmationId: string) {
  const shown = messages.findLastIndex((m) => m.parts.some((p) =>
    p.type === "dynamic-tool" && p.toolName === "preview_order" && p.state === "output-available" &&
    (p.output as any)?.structuredContent?.confirmation_id === confirmationId));
  if (shown < 0) return 0;
  const replies = messages.slice(shown + 1).filter((m) => m.role === "user");
  return replies.every((m) => YES.test(textOf(m))) ? replies.length : 0;
}


// The cart may be cleared only if the last add was refused and the user then said yes
export function canReplaceCart(messages: UIMessage[]) {
  const [asked, reply] = messages.slice(-2);
  return !!reply && YES.test(textOf(reply)) && asked.parts.some((p) =>
    p.type === "dynamic-tool" && p.toolName === "add_to_cart" && JSON.stringify(p.output ?? "").includes("Cart has items from"));
}
