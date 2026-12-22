import { withUser } from "@/lib/http";
import { cancelOrder, trackOrder } from "@/lib/commerce";

type Ctx = { params: Promise<{ id: string }> };
const id = async (ctx: Ctx) => Number((await ctx.params).id) || 0;

export async function GET(req: Request, ctx: Ctx) {
  return withUser(req, async (user) => trackOrder(user, await id(ctx)));
}

export async function DELETE(req: Request, ctx: Ctx) {
  return withUser(req, async (user) => cancelOrder(user, await id(ctx)));
}
