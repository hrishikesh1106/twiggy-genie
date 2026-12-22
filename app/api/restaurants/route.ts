import { withUser } from "@/lib/http";
import { searchRestaurants } from "@/lib/commerce";

export async function GET(req: Request) {
  return withUser(req, (user) => {
    const p = new URL(req.url).searchParams;
    const num = (k: string) => Number(p.get(k)) || undefined;
    return searchRestaurants(user, {
      query: p.get("query") ?? undefined, cuisine: p.get("cuisine") ?? undefined, vegOnly: p.get("veg") === "true",
      maxPrice: num("max_price"), minRating: num("min_rating"), maxEta: num("max_eta"),
      minSpice: num("min_spice"), maxSpice: num("max_spice"),
    });
  });
}
