import { withUser } from "@/lib/http";
import { placeOrder } from "@/lib/commerce";

export async function POST(req: Request) {
  return withUser(req, async (user) => {
    const b = await req.json().catch(() => ({}));
    return placeOrder(user, String(b.confirmation_id), b.confirm_high_value === true);
  });
}
