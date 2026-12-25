import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { dishes, orders, restaurants } from "@/db/schema";
import type { User } from "./commerce";
import { unsafeReason } from "./rules";

// Dishes from past orders, most often ordered first (ties: most recent first)
export function rankDishes(past: { items: { dishId: string }[] }[]) {
  const times = new Map<string, number>();
  for (const order of past) for (const item of order.items) times.set(item.dishId, (times.get(item.dishId) ?? 0) + 1);
  return [...times].sort((a, b) => b[1] - a[1]);
}

// The user's "usual": their top dish that is still safe for them and can be ordered now
export async function findUsual(user: User) {
  const past = await db.select().from(orders)
    .where(and(eq(orders.userId, user.id), isNull(orders.cancelledAt)))
    .orderBy(desc(orders.id)).limit(20);
  for (const [dishId, times] of rankDishes(past).slice(0, 5)) {
    const [row] = await db.select().from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(dishes.id, dishId));
    if (!row || !row.restaurants.isOpen || row.restaurants.city !== user.city || unsafeReason(row.dishes, user)) continue;
    return { dish_id: dishId, name: row.dishes.name as string, price: row.dishes.price as number, restaurant: row.restaurants.name as string, times };
  }
  return null;
}
