import { expect, test, vi } from "vitest";
vi.mock("@/db", () => ({ db: {} }));
import { rankDishes } from "./usual";

test("the most ordered dish ranks first, ties go to the newest", () => {
  const order = (...ids: string[]) => ({ items: ids.map((dishId) => ({ dishId })) });
  expect(rankDishes([order("new"), order("fav"), order("fav"), order("old")])).toEqual([["fav", 2], ["new", 1], ["old", 1]]);
  expect(rankDishes([])).toEqual([]);
});
