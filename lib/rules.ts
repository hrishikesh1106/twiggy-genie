export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";
type Food = { vegType: "veg" | "egg" | "nonveg"; jainFriendly: boolean; allergens: string[] };
type Eater = { diet: Diet; allergens: string[] };

// Returns why this dish is unsafe for this user, or null if it is safe
export function unsafeReason(d: Food, u: Eater): string | null {
  const hit = d.allergens.filter((a) => u.allergens.includes(a));
  if (hit.length) return `contains your allergen: ${hit.join(", ")}`;
  if (u.diet === "veg" && d.vegType !== "veg") return "not vegetarian";
  if (u.diet === "jain" && (d.vegType !== "veg" || !d.jainFriendly)) return "not Jain";
  if (u.diet === "eggetarian" && d.vegType === "nonveg") return "contains meat or seafood";
  return null;
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Prep time + travel at 20 km/h (3 minutes per km)
export const etaMinutes = (prep: number, km: number) => Math.round(prep + km * 3);

export const STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"] as const;
const STARTS = [0, 1, 2, 5, 8]; // minutes after placing (compressed for demo)

export function orderStatus(placedAt: Date, cancelledAt: Date | null, now = new Date()) {
  if (cancelledAt) return "CANCELLED" as const;
  const mins = (now.getTime() - placedAt.getTime()) / 60000;
  return STAGES[STARTS.filter((s) => mins >= s).length - 1] ?? "PLACED";
}
