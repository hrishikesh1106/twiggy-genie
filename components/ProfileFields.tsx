import { useState } from "react";
import { ALLERGENS, CITIES } from "@/lib/profile";

export const input = "w-full rounded border border-gray-400 bg-background p-2";
export const button = "rounded bg-orange-600 p-2 text-white disabled:opacity-50";

type Values = { lat?: number; lng?: number; diet?: string; city?: string; budget?: number; address?: string; allergens?: string[] };

// Readable names for the stored values
const label = (s: string) =>
  ({ nonveg: "Non-veg", tree_nut: "Tree nut" })[s] ?? s[0].toUpperCase() + s.slice(1);

function LocationField({ lat, lng }: { lat?: number; lng?: number }) {
  const [at, setAt] = useState(lat !== undefined && lng !== undefined ? { lat, lng } : null);
  const [note, setNote] = useState("");

  function find() {
    setNote("Finding you...");
    navigator.geolocation.getCurrentPosition(
      (p) => { setAt({ lat: p.coords.latitude, lng: p.coords.longitude }); setNote("Location found. It will be saved with your details."); },
      () => setNote("Couldn't get your location. The city centre will be used."),
    );
  }

  return (
    <div>
      <button type="button" onClick={find} className="underline">Use my current location</button>
      <p className="text-sm text-gray-500">{note || "Saves your position for delivery times. It does not fill in the address."}</p>
      {at && <><input type="hidden" name="lat" value={at.lat} /><input type="hidden" name="lng" value={at.lng} /></>}
    </div>
  );
}

export function ProfileFields({ v = {} }: { v?: Values }) {
  return (
    <>
      <label>Diet
        <select name="diet" defaultValue={v.diet ?? "veg"} className={input}>
          {["veg", "jain", "eggetarian", "nonveg"].map((d) => <option key={d} value={d}>{label(d)}</option>)}
        </select>
      </label>
      <label>City
        <select name="city" defaultValue={v.city ?? "Chennai"} className={input}>
          {Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>Allergens</legend>
        <div className="flex flex-wrap gap-3">
          {ALLERGENS.map((a) => (
            <label key={a}>
              <input type="checkbox" name="allergens" value={a} defaultChecked={v.allergens?.includes(a)} /> {label(a)}
            </label>
          ))}
        </div>
      </fieldset>
      <label>Budget (₹)
        <input name="budget" type="number" min="1" step="1" required defaultValue={v.budget ?? 500} className={input} />
      </label>
      <label>Address
        <input name="address" maxLength={300} defaultValue={v.address} className={input} />
      </label>
      <LocationField lat={v.lat} lng={v.lng} />
    </>
  );
}

// Turns the form into the JSON shape the API expects
export function formData(form: HTMLFormElement) {
  const f = new FormData(form);
  return { ...Object.fromEntries(f), budget: Number(f.get("budget")), allergens: f.getAll("allergens") };
}

export async function errorText(res: Response) {
  const { error } = await res.json().catch(() => ({ error: "Something went wrong" }));
  return typeof error === "string" ? error : error.map((e: { message: string }) => e.message).join(", ");
}