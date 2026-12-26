import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, confirmations, dishes, orders, restaurants, users, type OrderItem } from "@/db/schema";
import { distanceKm, etaMinutes, orderStatus, unsafeReason } from "./rules";

export type User = typeof users.$inferSelect;
export class CommerceError extends Error {}
const fail = (message: string): never => { throw new CommerceError(message); };

export const HIGH_VALUE = 2000;
const CONFIRM_TTL_MS = 10 * 60 * 1000;

export type SearchFilters = {
  query?: string; cuisine?: string; vegOnly?: boolean; maxPrice?: number; minRating?: number;
  maxEta?: number; minSpice?: number; maxSpice?: number;
};

// The dataset has no category column, so desserts are recognised by dish name
const DESSERT = /brownie|custard|gulab jamun|rasmalai|chikki/i;

// Restaurant descriptions are untrusted (prompt injections), so they are never returned
export async function searchRestaurants(user: User, f: SearchFilters) {
  const rows = await db.select().from(dishes)
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(and(eq(restaurants.city, user.city), eq(restaurants.isOpen, true)));
  const q = f.query?.toLowerCase();
  const found = new Map<string, any>();

  for (const { dishes: d, restaurants: r } of rows) {
    const eta = etaMinutes(d.prepMinutes, distanceKm(user, r));
    if (unsafeReason(d, user)) continue;
    if (q && /^(desserts?|sweets?)$/.test(q)) { if (!DESSERT.test(d.name)) continue; }
    else if (q && !`${d.name} ${r.name}`.toLowerCase().includes(q)) continue;
    if (f.cuisine && r.cuisine.toLowerCase() !== f.cuisine.toLowerCase()) continue;
    if (f.vegOnly && d.vegType !== "veg") continue;
    if (f.maxPrice && d.price > f.maxPrice) continue;
    if (f.minRating && r.rating < f.minRating) continue;
    if (f.maxEta && eta > f.maxEta) continue;
    if (f.minSpice && d.spiceLevel < f.minSpice) continue;
    if (f.maxSpice && d.spiceLevel > f.maxSpice) continue;
    if (!found.has(r.id)) found.set(r.id, { restaurant_id: r.id, name: r.name, cuisine: r.cuisine, rating: r.rating, dishes: [] });
    found.get(r.id).dishes.push({ dish_id: d.id, name: d.name, price: d.price, spice_level: d.spiceLevel, rating: d.rating, eta_minutes: eta });
  }

  return [...found.values()]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 8)
    .map((r) => ({ ...r, dishes: r.dishes.sort((a: any, b: any) => b.rating - a.rating).slice(0, 5) }));
}

export async function getMenu(user: User, restaurantId: string) {
  const [r] = await db.select().from(restaurants).where(eq(restaurants.id, restaurantId));
  if (!r) fail("Restaurant not found");
  const all = await db.select().from(dishes).where(eq(dishes.restaurantId, restaurantId));
  const safe = all.filter((d) => !unsafeReason(d, user));
  return {
    restaurant_id: r.id, name: r.name, city: r.city, is_open: r.isOpen,
    hidden_unsafe_dishes: all.length - safe.length,
    dishes: safe.map((d) => ({ dish_id: d.id, name: d.name, price: d.price, spice_level: d.spiceLevel, rating: d.rating, allergens: d.allergens })),
  };
}

function cartRows(userId: number) {
  return db.select().from(cartItems)
    .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(eq(cartItems.userId, userId))
    .orderBy(dishes.id);
}

export async function viewCart(user: User) {
  const rows = await cartRows(user.id);
  const items = rows.map((x) => ({ dish_id: x.dishes.id, name: x.dishes.name, price: x.dishes.price, quantity: x.cart_items.quantity }));
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const r = rows[0]?.restaurants;
  const eta = r ? etaMinutes(Math.max(...rows.map((x) => x.dishes.prepMinutes)), distanceKm(user, r)) : undefined;
  return { restaurant: r ? { restaurant_id: r.id, name: r.name } : null, items, total, eta_minutes: eta, over_budget: total > user.budget };
}

// quantity is a change: positive adds, negative removes
export async function addToCart(user: User, dishId: string, quantity = 1, replaceCart = false) {
  const [row] = await db.select().from(dishes)
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(eq(dishes.id, dishId));
  if (!row) fail("Dish not found");
  const { dishes: d, restaurants: r } = row;
  const cart = await cartRows(user.id);
  const current = cart.find((x) => x.dishes.id === dishId)?.cart_items.quantity ?? 0;
  const next = current + quantity;
  const where = and(eq(cartItems.userId, user.id), eq(cartItems.dishId, dishId));

  if (next <= 0) {
    await db.delete(cartItems).where(where);
    return viewCart(user);
  }
  if (next > 50) fail("Maximum 50 of one dish");
  if (quantity > 0) {
    const reason = unsafeReason(d, user);
    if (reason) fail(`Cannot add ${d.name}: ${reason}`);
    if (!r.isOpen) fail(`${r.name} is closed`);
    if (r.city !== user.city) fail(`${r.name} does not deliver to ${user.city}`);
    if (cart.some((x) => x.restaurants.id !== r.id)) {
      if (!replaceCart) fail(`Cart has items from ${cart[0].restaurants.name}. Set replace_cart to true to start over.`);
      await db.delete(cartItems).where(eq(cartItems.userId, user.id));
    }
  }
  await db.insert(cartItems).values({ userId: user.id, dishId, quantity: next })
    .onConflictDoUpdate({ target: [cartItems.userId, cartItems.dishId], set: { quantity: next } });
  return viewCart(user);
}

// Re-checks everything, since profile or restaurant may have changed
async function checkedCart(user: User) {
  const rows = await cartRows(user.id);
  if (!rows.length) fail("Cart is empty");
  for (const x of rows) {
    const reason = unsafeReason(x.dishes, user);
    if (reason) fail(`${x.dishes.name}: ${reason}. Remove it first.`);
    if (!x.restaurants.isOpen) fail(`${x.restaurants.name} is closed`);
    if (x.restaurants.city !== user.city) fail(`${x.restaurants.name} does not deliver to ${user.city}`);
  }
  const items: OrderItem[] = rows.map((x) => ({ dishId: x.dishes.id, name: x.dishes.name, price: x.dishes.price, quantity: x.cart_items.quantity }));
  return { items, total: items.reduce((s, i) => s + i.price * i.quantity, 0), restaurantId: rows[0].restaurants.id };
}

export async function previewOrder(user: User) {
  const { items, total } = await checkedCart(user);
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + CONFIRM_TTL_MS);
  await db.insert(confirmations).values({ id, userId: user.id, items, total, expiresAt });
  return { confirmation_id: id, expires_at: expiresAt.toISOString(), ...(await viewCart(user)), requires_high_value_confirmation: total > HIGH_VALUE };
}

const signature = (items: OrderItem[]) => JSON.stringify(items.map((i) => [i.dishId, i.quantity, i.price]));

export async function placeOrder(user: User, confirmationId: string, confirmHighValue = false) {
  const valid = and(eq(confirmations.id, confirmationId), eq(confirmations.userId, user.id),
    isNull(confirmations.usedAt), gt(confirmations.expiresAt, new Date()));
  const [c] = await db.select().from(confirmations).where(valid);
  if (!c) fail("Invalid, expired or already used confirmation id. Call preview_order again.");
  const cart = await checkedCart(user);
  if (signature(cart.items) !== signature(c.items)) fail("Cart changed after preview. Call preview_order again.");
  if (cart.total > HIGH_VALUE && !confirmHighValue) fail(`Total ₹${cart.total} is above ₹${HIGH_VALUE}. Ask the user again, then set confirm_high_value to true.`);

  // Atomic claim: only one concurrent call can use an id
  const [claimed] = await db.update(confirmations).set({ usedAt: sql`now()` }).where(valid).returning();
  if (!claimed) fail("Confirmation id already used");
  const [order] = await db.insert(orders)
    .values({ userId: user.id, restaurantId: cart.restaurantId, confirmationId, items: cart.items, total: cart.total })
    .returning();
  await db.delete(cartItems).where(eq(cartItems.userId, user.id));
  return present(order);
}

const present = (o: typeof orders.$inferSelect) => ({
  order_id: o.id, status: orderStatus(o.placedAt, o.cancelledAt), items: o.items, total: o.total, placed_at: o.placedAt.toISOString(),
});

async function findOrder(user: User, orderId?: number) {
  const mine = eq(orders.userId, user.id);
  const [o] = await db.select().from(orders)
    .where(orderId === undefined ? mine : and(mine, eq(orders.id, orderId)))
    .orderBy(desc(orders.id)).limit(1);
  return o ?? fail("Order not found");
}

export const trackOrder = async (user: User, orderId?: number) => present(await findOrder(user, orderId));

export async function cancelOrder(user: User, orderId: number) {
  const o = await findOrder(user, orderId);
  const status = orderStatus(o.placedAt, o.cancelledAt);
  if (status !== "PLACED" && status !== "ACCEPTED") fail(`Cannot cancel an order that is ${status}`);
  const [updated] = await db.update(orders).set({ cancelledAt: new Date() }).where(eq(orders.id, o.id)).returning();
  return present(updated);
}
