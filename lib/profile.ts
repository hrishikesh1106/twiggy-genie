import { z } from "zod";
import { distanceKm } from "./rules";

export const CITIES = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
} as const;

export type City = keyof typeof CITIES;

export const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish", "fish", "sesame", "mustard"] as const;

const ALIASES: Record<string, string[]> = {
  peanuts: ["peanut"], tree_nuts: ["tree_nut"], nut: ["peanut", "tree_nut"], nuts: ["peanut", "tree_nut"],
  milk: ["dairy"], lactose: ["dairy"], wheat: ["gluten"], eggs: ["egg"], soya: ["soy"], prawn: ["shellfish"],
};

// Unknown allergens are rejected, never silently dropped
const allergens = z.array(z.string()).transform((list) => [
  ...new Set(list.flatMap((a) => {
    const key = a.trim().toLowerCase().replace(/[\s-]+/g, "_");
    return ALIASES[key] ?? [key];
  })),
]).pipe(z.array(z.enum(ALLERGENS)));

const city = z.string().transform((s, ctx) => {
  const wanted = s.trim().toLowerCase() === "bangalore" ? "bengaluru" : s.trim().toLowerCase();
  const found = (Object.keys(CITIES) as City[]).find((c) => c.toLowerCase() === wanted);
  if (!found) {
    ctx.addIssue({ code: "custom", message: `Unsupported city. Use one of: ${Object.keys(CITIES).join(", ")}` });
    return z.NEVER;
  }
  return found;
});

export const profileSchema = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: allergens.default([]),
  city,
  budget: z.number().int().positive().default(500),
  address: z.string().max(300).default(""),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

export const signupSchema = profileSchema.extend({
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(8).max(72),
});

// The user's own position if it is within 50 km of their city, otherwise the city centre
export function locate(p: { city: City; lat?: number; lng?: number }) {
  const centre = CITIES[p.city];
  if (p.lat === undefined || p.lng === undefined) return centre;
  const here = { lat: p.lat, lng: p.lng };
  return distanceKm(here, centre) <= 50 ? here : centre;
}