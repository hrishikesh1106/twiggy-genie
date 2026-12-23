"use client";
import { useChat } from "@ai-sdk/react";
import { useEffect, useState, type FormEvent } from "react";
import { button, input } from "@/components/ProfileFields";

type Cart = { restaurant: { name: string } | null; items: { dish_id: string; name: string; price: number; quantity: number }[]; total: number; eta_minutes?: number; over_budget: boolean };

export default function Chat() {
  const { messages, sendMessage, status, error } = useChat();
  const [text, setText] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const busy = status === "submitted" || status === "streaming";
  // Changes whenever a tool finishes, so the cart updates while Genie works
  const toolsDone = messages.flatMap((m) => m.parts).filter((p) => p.type === "dynamic-tool" && p.state === "output-available").length;

  useEffect(() => {
    fetch("/api/chat").then(async (res) => {
      if (res.status === 401) window.location.href = "/login";
      else if (res.ok) setCart(await res.json());
    });
  }, [toolsDone, status]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    sendMessage({ text });
    setText("");
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 md:flex-row">
      <main className="flex flex-1 flex-col gap-3">
        <h1 className="text-2xl font-bold">Genie</h1>
        {messages.map((m) => (
          <div key={m.id} className={m.role === "user" ? "self-end rounded-lg bg-orange-600 p-3 text-white" : "flex flex-col gap-2"}>
            {m.parts.map((p, i) => {
              if (p.type === "text") return <p key={i} className="whitespace-pre-wrap">{p.text}</p>;
              if (p.type !== "dynamic-tool") return null;
              return (
                <details key={i} className="rounded border border-gray-400 p-2 text-sm">
                  <summary>Tool: {p.toolName} {p.state === "output-error" || (p.output as any)?.isError ? "✗" : p.state === "output-available" ? "✓" : "…"}</summary>
                  <pre className="max-h-60 overflow-auto whitespace-pre-wrap">{JSON.stringify({ input: p.input, output: p.output, error: p.errorText }, null, 2)}</pre>
                </details>
              );
            })}
          </div>
        ))}
        {busy && <p>Thinking...</p>}
        {error && <p className="text-red-500">Something went wrong. Please try again.</p>}
        <form onSubmit={submit} className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Something spicy under ₹300" className={input} />
          <button disabled={busy} className={button}>Send</button>
        </form>
        <a href="/profile" className="underline">Profile</a>
      </main>
      <aside className="h-fit rounded border border-gray-400 p-3 md:w-72">
        <h2 className="font-bold">Cart</h2>
        {!cart?.items.length ? <p>Empty</p> : (
          <>
            <p>{cart.restaurant?.name}</p>
            {cart.items.map((i) => <p key={i.dish_id}>{i.quantity} × {i.name}: ₹{i.price * i.quantity}</p>)}
            <p className="font-bold">Total ₹{cart.total}</p>
            <p>ETA {cart.eta_minutes} min</p>
            {cart.over_budget && <p className="text-red-500">Over your budget</p>}
          </>
        )}
      </aside>
    </div>
  );
}
