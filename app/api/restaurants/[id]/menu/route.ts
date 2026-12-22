import { withUser } from "@/lib/http";
import { getMenu } from "@/lib/commerce";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return withUser(req, async (user) => getMenu(user, (await ctx.params).id));
}
