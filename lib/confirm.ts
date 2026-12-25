import type { UIMessage } from "ai";

const WORD = "(yes|y|yeah|yep|han|haan|haa|ha|sure)( ji| please)?";
const ACTION = "((place|confirm)( (it|the order|my order))?|order (it|this)|go ahead|(order )?(kar|karva|karwa|laga|manga|mangwa) ?(do|dena|dijiye|de))";
const YES = new RegExp(`^(${WORD}([, ]+${ACTION})?|${ACTION})( please)?[.! ]*$`, "i");
const NO = /\b(no|nope|not|don'?t|cancel|stop|wait|nahi|mat)\b/i;

// Speech often repeats words ("yes yes"), so repeats are merged
const textOf = (m: UIMessage) => m.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim()
  .replace(/\b(\w+)([ ,.!]+\1\b)+/gi, "$1");

// How many times the user said yes after seeing this preview. 0 = not allowed to order
export function approvals(messages: UIMessage[], confirmationId: string) {
  const shown = messages.findLastIndex((m) => m.parts.some((p) =>
    p.type === "dynamic-tool" && p.toolName === "preview_order" && p.state === "output-available" &&
    (p.output as any)?.structuredContent?.confirmation_id === confirmationId));
  if (shown < 0) return 0;
  const replies = messages.slice(shown + 1).filter((m) => m.role === "user").map(textOf);
  if (replies.some((t) => NO.test(t))) return 0;
  // Count the yeses at the end, so one unclear reply doesn't block a later clear yes
  return replies.length - 1 - replies.findLastIndex((t) => !YES.test(t));
}

// The cart may be cleared only if the last add was refused and the user then said yes
export function canReplaceCart(messages: UIMessage[]) {
  const [asked, reply] = messages.slice(-2);
  return !!reply && YES.test(textOf(reply)) && asked.parts.some((p) =>
    p.type === "dynamic-tool" && p.toolName === "add_to_cart" && JSON.stringify(p.output ?? "").includes("Cart has items from"));
}


// The id of the newest preview, so the model can't send an old one
export function latestPreviewId(messages: UIMessage[]): string | undefined {
  return messages.flatMap((m) => m.parts).flatMap((p) =>
    p.type === "dynamic-tool" && p.toolName === "preview_order" && p.state === "output-available"
      ? [(p.output as any)?.structuredContent?.confirmation_id] : []).filter(Boolean).at(-1);
}
