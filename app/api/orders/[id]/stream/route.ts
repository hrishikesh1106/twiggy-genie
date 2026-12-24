import { getUser } from "@/lib/auth";
import { trackOrder } from "@/lib/commerce";

// Server-Sent Events: pushes a message each time the order status changes
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getUser(req);
  if (!user) return new Response("Unauthorized", { status: 401 });
  const id = Number((await ctx.params).id) || 0;
  let order = await trackOrder(user, id).catch(() => null); // only the owner's orders are found
  if (!order) return new Response("Order not found", { status: 404 });

  const stream = new ReadableStream({
    async start(controller) {
      let last = "";
      try {
        while (!req.signal.aborted && order) {
          if (order.status !== last) {
            last = order.status;
            controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ status: last })}\n\n`));
          }
          if (last === "DELIVERED" || last === "CANCELLED") break;
          await new Promise((r) => setTimeout(r, 3000));
          order = await trackOrder(user, id);
        }
        controller.close();
      } catch {
        // The browser went away, or the database hiccupped: EventSource reconnects by itself
        try { controller.close(); } catch {}
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" } });
}
