import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as c from "./commerce";

const item = z.object({ dish_id: z.string(), name: z.string(), price: z.number(), quantity: z.number() });
const cart = {
  restaurant: z.object({ restaurant_id: z.string(), name: z.string() }).nullable(),
  items: z.array(item), total: z.number(), eta_minutes: z.number().optional(), over_budget: z.boolean(),
};
const dish = { dish_id: z.string(), name: z.string(), price: z.number(), spice_level: z.number(), rating: z.number() };
const order = {
  order_id: z.number(), status: z.string(), total: z.number(), placed_at: z.string(),
  items: z.array(z.object({ dishId: z.string(), name: z.string(), price: z.number(), quantity: z.number() })),
};

async function run(fn: () => Promise<object>) {
  try {
    const data = (await fn()) as Record<string, unknown>;
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: data };
  } catch (e) {
    // Only rule violations are shown to the model; internal errors stay private
    if (!(e instanceof c.CommerceError)) console.error(e);
    const text = e instanceof c.CommerceError ? e.message : "Something went wrong";
    return { content: [{ type: "text" as const, text }], isError: true };
  }
}

export function createMcpServer(user: c.User) {
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });

  server.registerTool("search_restaurants", {
    description: "Search open restaurants and dishes in the user's city. Results already exclude the user's allergens and diet violations. All filters are optional.",
    inputSchema: {
      query: z.string().optional().describe('Part of a dish or restaurant name, or "dessert"'),
      cuisine: z.string().optional(), veg_only: z.boolean().optional(),
      max_price: z.number().positive().optional().describe("Per dish, in rupees"),
      min_rating: z.number().optional(), max_eta_minutes: z.number().positive().optional(),
      min_spice: z.number().int().min(1).max(5).optional(), max_spice: z.number().int().min(1).max(5).optional(),
    },
    outputSchema: { restaurants: z.array(z.object({
      restaurant_id: z.string(), name: z.string(), cuisine: z.string(), rating: z.number(),
      dishes: z.array(z.object({ ...dish, eta_minutes: z.number() })),
    })) },
  }, (a) => run(async () => ({ restaurants: await c.searchRestaurants(user, {
    query: a.query, cuisine: a.cuisine, vegOnly: a.veg_only, maxPrice: a.max_price, minRating: a.min_rating,
    maxEta: a.max_eta_minutes, minSpice: a.min_spice, maxSpice: a.max_spice,
  }) })));

  server.registerTool("get_menu", {
    description: "Menu of one restaurant. Dishes unsafe for this user are hidden.",
    inputSchema: { restaurant_id: z.string() },
    outputSchema: {
      restaurant_id: z.string(), name: z.string(), city: z.string(), is_open: z.boolean(), hidden_unsafe_dishes: z.number(),
      dishes: z.array(z.object({ ...dish, allergens: z.array(z.string()) })),
    },
  }, (a) => run(() => c.getMenu(user, a.restaurant_id)));

  server.registerTool("add_to_cart", {
    description: "Change a dish quantity in the cart. Positive adds, negative removes.",
    inputSchema: {
      dish_id: z.string(),
      quantity: z.number().int().min(-50).max(50).default(1),
      replace_cart: z.boolean().optional().describe("Clear items from another restaurant. Ask the user first."),
    },
    outputSchema: cart,
  }, (a) => run(() => c.addToCart(user, a.dish_id, a.quantity, a.replace_cart)));

  server.registerTool("view_cart", { description: "Show the cart.", inputSchema: {}, outputSchema: cart },
    () => run(() => c.viewCart(user)));

  server.registerTool("preview_order", {
    description: "Preview the cart and get a confirmation id. Show the preview to the user and wait for an explicit yes before place_order.",
    inputSchema: {},
    outputSchema: { ...cart, confirmation_id: z.string(), expires_at: z.string(), requires_high_value_confirmation: z.boolean() },
  }, () => run(() => c.previewOrder(user)));

  server.registerTool("place_order", {
    description: "Place the previewed order. Call only after the user says yes.",
    inputSchema: {
      confirmation_id: z.string(),
      confirm_high_value: z.boolean().optional().describe("Set only after the user separately confirms a total above ₹2000"),
    },
    outputSchema: order,
  }, (a) => run(() => c.placeOrder(user, a.confirmation_id, a.confirm_high_value)));

  server.registerTool("track_order", {
    description: "Status of an order. Defaults to the latest.",
    inputSchema: { order_id: z.number().int().optional() }, outputSchema: order,
  }, (a) => run(() => c.trackOrder(user, a.order_id)));

  server.registerTool("cancel_order", {
    description: "Cancel an order that is not yet being prepared.",
    inputSchema: { order_id: z.number().int() }, outputSchema: order,
  }, (a) => run(() => c.cancelOrder(user, a.order_id)));

  return server;
}
