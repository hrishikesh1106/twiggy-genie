import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";

// In-memory Postgres, so tests never touch the real database
vi.mock("@/db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const client = new PGlite();
  for (const f of readdirSync("drizzle").filter((f) => f.endsWith(".sql"))) {
    await client.exec(readFileSync(`drizzle/${f}`, "utf8"));
  }
  return { db: drizzle(client) };
});

import { db } from "@/db";
import { dishes, restaurants, users } from "@/db/schema";
import { addToCart, placeOrder, previewOrder, type User } from "@/lib/commerce";

let user: User;

beforeAll(async () => {
  await db.insert(restaurants).values({ id: "R1", name: "Test", city: "Chennai", cuisine: "South Indian", description: "x", lat: 13.08, lng: 80.27, rating: 4, openHours: "10:00-23:00", isOpen: true, priceBand: 1 });
  const dish = { restaurantId: "R1", vegType: "veg" as const, jainFriendly: false, spiceLevel: 1, allergens: [], prepMinutes: 10, rating: 4 };
  await db.insert(dishes).values([
    { ...dish, id: "D1", name: "Idli", price: 100 },
    { ...dish, id: "D2", name: "Peanut Chutney", price: 50, allergens: ["peanut"] },
    { ...dish, id: "D3", name: "Chicken", price: 200, vegType: "nonveg" },
  ]);
  [user] = await db.insert(users).values({ email: "a@b.c", city: "Chennai", lat: 13.08, lng: 80.27, diet: "veg", allergens: ["peanut"] }).returning();
});

describe("guardrails", () => {
  it("blocks allergens and diet violations", async () => {
    await expect(addToCart(user, "D2")).rejects.toThrow("allergen");
    await expect(addToCart(user, "D3")).rejects.toThrow("vegetarian");
  });
  it("needs a valid id, used once", async () => {
    await addToCart(user, "D1");
    await expect(placeOrder(user, "made-up")).rejects.toThrow("Invalid");
    const p = await previewOrder(user);
    expect((await placeOrder(user, p.confirmation_id)).status).toBe("PLACED");
    await expect(placeOrder(user, p.confirmation_id)).rejects.toThrow("Invalid");
  });
  it("rejects a changed cart and asks again above 2000", async () => {
    await addToCart(user, "D1", 21);
    const p = await previewOrder(user);
    await expect(placeOrder(user, p.confirmation_id)).rejects.toThrow("above");
    await addToCart(user, "D1", 1);
    await expect(placeOrder(user, p.confirmation_id, true)).rejects.toThrow("changed");
  });
});
