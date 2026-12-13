/**
 * Canonical charging-location types. Firebase-free (no runtime imports) so
 * it can be used by the calculation engine and unit tests under Node's ESM
 * loader, which cannot resolve the Firebase-backed types.ts at runtime.
 */

export type LocationType = "Home" | "Office" | "Public Charger" | "Other";

export const LOCATION_TYPES: LocationType[] = ["Home", "Office", "Public Charger"];

const PUBLIC_CHARGER_KEYWORDS = ["public", "hyper", "fast", "station", "pump", "mall", "highway"];

export function locationTypeOf(location: string | undefined | null): LocationType {
  const loc = (location || "").trim().toLowerCase();
  if (!loc || loc === "home") return "Home";
  if (loc.includes("office") || loc.includes("work")) return "Office";
  if (PUBLIC_CHARGER_KEYWORDS.some((k) => loc.includes(k))) return "Public Charger";
  return "Other";
}
