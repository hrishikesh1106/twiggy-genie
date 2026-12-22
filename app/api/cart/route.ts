import { withUser } from "@/lib/http";
import { addToCart, viewCart } from "@/lib/commerce";

export async function GET(req: Request) {
  return withUser(req, viewCart);
}

export async function POST(req: Request) {
  return withUser(req, async (user) => {
    const b = await req.json().catch(() => ({}));
    const qty = Number.isInteger(b.quantity) ? b.quantity : 1;
    return addToCart(user, String(b.dish_id), qty, b.replace_cart === true);
  });
}
