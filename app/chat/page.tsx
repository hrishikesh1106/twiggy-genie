"use client";
import { useChat } from "@ai-sdk/react";
import { Voice } from "@/components/Voice";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BottomNav, PROMPTS, Sidebar } from "@/components/Sidebar";
import { suggest } from "@/lib/suggest";
import { Loader, MenuList, ToolTrace } from "@/components/ToolActivity";
import type { UIMessage } from "ai";
import { OrderTracker } from "@/components/OrderTracker";

type Cart = { restaurant: { name: string } | null; items: { dish_id: string; name: string; price: number; quantity: number }[]; total: number; eta_minutes?: number; over_budget: boolean };

// If place_order was tried and failed, show our own message, not the AI's
function textFor(m: UIMessage, text: string) {
  const tries = m.parts.flatMap((p) => (p.type === "dynamic-tool" && p.toolName === "place_order" ? [p.output as any] : []));
  const failed = tries.length > 0 && !tries.some((o) => o?.structuredContent?.order_id);
  return failed ? 'Your order is not placed yet. Reply "yes" to confirm, or say "place my order" for a fresh preview.' : text;
}
export default function Chat() {
  const { messages, sendMessage, status, error } = useChat();
  const [text, setText] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartOpen, setCartOpen] = useState(false); // phones only
  const count = cart?.items.reduce((sum, i) => sum + i.quantity, 0) ?? 0;
  // Opens the cart if its tab was tapped on another page; closes it on leaving
  useEffect(() => {
    if (sessionStorage.getItem("openCart")) { sessionStorage.removeItem("openCart"); setCartOpen(true); }
    return () => setCartOpen(false);
  }, []);
  const busy = status === "submitted" || status === "streaming";
  // Changes whenever a tool finishes, so the cart updates while Genie works
  const toolsDone = messages.flatMap((m) => m.parts).filter((p) => p.type === "dynamic-tool" && p.state === "output-available").length;

  const last = messages.at(-1);
  const lastPart = last?.role === "assistant" ? last.parts.at(-1) : undefined;
  const working = busy && lastPart?.type !== "text";
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: "nearest" }); }, [messages, status]);

  useEffect(() => {
    fetch("/api/chat").then(async (res) => {
      if (res.status === 401) window.location.href = "/login";
      else if (res.ok) setCart(await res.json());
    });
  }, [toolsDone, status]);

  function send(value: string) {
    if (!value.trim() || busy) return;
    sendMessage({ text: value });
    setText("");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    send(text);
  }

  return (
    <div className="flex h-dvh pb-16 lg:pb-0">
      <Sidebar />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-sand bg-white p-4">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-orange-600 text-white">✦</div>
          <div className="flex-1">
            <h1 className="font-bold">Genie</h1>
            <p className="text-sm text-gray-500">Your food ordering assistant</p>
          </div>
        </header>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          {!messages.length && (
            <div className="m-auto text-center">
              <p className="text-2xl font-bold">What are you craving?</p>
              <p className="text-gray-500">Tell me a dish, a budget or a mood.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {PROMPTS.map((t) => <button key={t} onClick={() => send(t)} className="rounded-full border border-sand bg-white px-4 py-2 text-sm hover:border-orange-600">{t}</button>)}
              </div>
            </div>
          )}
          {messages.map((m, n) => {
            const tools = m.parts.filter((x) => x.type === "dynamic-tool");
            // Print the menu only when the user asked to see one
            const asked = messages[n - 1]?.parts.some((x) => x.type === "text" && /menu|dishes/i.test(x.text));
            const menu = m.role === "assistant" && asked ? tools.findLast((x) => x.toolName === "get_menu") : undefined;
            return (
              <div key={m.id} className={m.role === "user" ? "max-w-[80%] self-end rounded-2xl bg-orange-600 px-4 py-3 text-white" : "flex max-w-[95%] flex-col gap-2 lg:max-w-[85%]"}>
                {tools.length > 0 && <ToolTrace parts={tools} />}
                {m.parts.map((x, i) => x.type === "text" && x.text && (
                  <p key={i} className={m.role === "user" ? "whitespace-pre-wrap" : "whitespace-pre-wrap rounded-2xl bg-white px-4 py-3 shadow-sm"}>{textFor(m, x.text).split("**").map((s, j) => (j % 2 ? <strong key={j}>{s}</strong> : s))}</p>
                ))}
                {menu && <MenuList part={menu} />}
                                {tools.map((t) => {
                  const orderId = (t.output as any)?.structuredContent?.order_id;
                  return (t.toolName === "place_order" || t.toolName === "track_order") && orderId ? <OrderTracker key={t.toolCallId} id={orderId} /> : null;
                })}
              </div>
            );
          })}
          {working && <Loader tool={lastPart?.type === "dynamic-tool" ? lastPart.toolName : undefined} />}
          {!busy && last?.role === "assistant" && (
            <div className="flex shrink-0 flex-wrap gap-2">
              {[...new Map(suggest(last).map((s) => [s.label, s])).values()].map((s) => (
                <button key={s.label} onClick={() => send(s.send)} className="shrink-0 rounded-xl border border-orange-600/30 bg-orange-600/5 px-4 py-2 text-sm font-medium text-orange-600 hover:bg-orange-600/10">{s.label}</button>
              ))}
            </div>
          )}
          {error && <p className="text-red-600">Something went wrong. Please try again.</p>}
          <div ref={end} />
        </div>

                <form onSubmit={submit} className="flex items-center gap-2 border-t border-sand bg-white p-2 lg:p-4">
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Message Genie" placeholder="Ask Genie..." className="min-w-0 flex-1 rounded-full bg-sand px-5 py-3" />
          <Voice onSpeech={send} busy={busy} typing={text.trim().length > 0}
            reply={!busy && last?.role === "assistant" ? last.parts.map((x) => (x.type === "text" ? textFor(last, x.text) : "")).join(" ").trim() : ""}>
            <button disabled={busy} aria-label="Send" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange-600 text-white disabled:opacity-50">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-6 w-6">
                <path d="M4 4l17 8-17 8 2.5-7L13 12l-6.5-1z" />
              </svg>
            </button>
          </Voice>
        </form>
      </main>

      {cartOpen && <button type="button" aria-label="Close cart" onClick={() => setCartOpen(false)} className="fixed inset-0 z-10 bg-black/40 lg:hidden" />}
      <aside className={`${cartOpen ? "fixed inset-x-0 bottom-16 z-20 max-h-[70dvh] rounded-t-3xl shadow-2xl" : "hidden"} overflow-y-auto bg-white p-5 lg:static lg:block lg:max-h-none lg:w-80 lg:shrink-0 lg:rounded-none lg:border-l lg:border-sand lg:shadow-none`}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Your cart</h2>
          <button type="button" onClick={() => setCartOpen(false)} className="text-sm underline lg:hidden">Close</button>
        </div>
        {!cart?.items.length ? <p className="text-gray-500">Your cart is empty.</p> : (
          <div className="flex flex-col gap-3">
            <p className="font-semibold">{cart.restaurant?.name}</p>
            {cart.items.map((i) => (
              <p key={i.dish_id} className="flex justify-between gap-2 rounded-xl bg-cream p-3 text-sm">
                <span>{i.quantity} × {i.name}</span><span>₹{i.price * i.quantity}</span>
              </p>
            ))}
            <p className="flex justify-between border-t border-sand pt-3 font-bold"><span>Total</span><span>₹{cart.total}</span></p>
            <p className="text-sm text-gray-500">Estimated delivery: {cart.eta_minutes} min</p>
            {cart.over_budget && <p className="text-sm text-red-600">Over your budget</p>}
          </div>
        )}
      </aside>
      <BottomNav active={cartOpen ? "cart" : "genie"} count={count} onGenie={() => setCartOpen(false)} onCart={() => setCartOpen((open) => !open)} />
    </div>
  );
}
