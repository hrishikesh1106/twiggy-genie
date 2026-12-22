import { readFileSync } from "node:fs";
import { db } from "../db";
import { restaurants, dishes } from "../db/schema";

const load = (file: string) => JSON.parse(readFileSync(`data/${file}`, "utf8"));

async function main() {
  const r = load("restaurants.json").map((x: any) => ({
    id: x.id, name: x.name, city: x.city, cuisine: x.cuisine, description: x.description,
    lat: x.lat, lng: x.lng, rating: x.rating,
    openHours: x.open_hours, isOpen: x.is_open, priceBand: x.price_band,
  }));
  const d = load("dishes.json").map((x: any) => ({
    id: x.id, restaurantId: x.restaurant_id, name: x.name, vegType: x.veg_type,
    jainFriendly: x.jain_friendly, spiceLevel: x.spice_level, allergens: x.allergens,
    price: x.price, prepMinutes: x.prep_minutes, rating: x.rating,
  }));

  await db.insert(restaurants).values(r).onConflictDoNothing();
  for (let i = 0; i < d.length; i += 500) {
    await db.insert(dishes).values(d.slice(i, i + 500)).onConflictDoNothing();
  }
  console.log(`Seeded ${r.length} restaurants, ${d.length} dishes`);
}

main();
