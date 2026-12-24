import { expect, test } from "vitest";
import { approvals } from "./confirm";

const preview: any = { id: "1", role: "assistant", parts: [{ type: "dynamic-tool", toolName: "preview_order", toolCallId: "a",
  state: "output-available", input: {}, output: { structuredContent: { confirmation_id: "abc" } } }] };
const user = (text: string): any => ({ id: text, role: "user", parts: [{ type: "text", text }] });

test("order needs a yes after the preview", () => {
  expect(approvals([user("yes")], "abc")).toBe(0);
  expect(approvals([preview], "abc")).toBe(0);
  expect(approvals([preview, user("no")], "abc")).toBe(0);
  expect(approvals([preview, user("yes")], "abc")).toBe(1);
  expect(approvals([preview, user("yes"), user("yes, place it")], "abc")).toBe(2);
});

test("Hinglish yes, and an unclear reply doesn't block a later yes", () => {
  for (const t of ["han order kar do", "yes order it", "haan", "order it"]) expect(approvals([preview, user(t)], "abc")).toBe(1);
  expect(approvals([preview, user("hmm what is the eta"), user("yes")], "abc")).toBe(1);
  expect(approvals([preview, user("nahi"), user("yes")], "abc")).toBe(0);
  expect(approvals([preview, user("yes but remove the dosa")], "abc")).toBe(0);
});
