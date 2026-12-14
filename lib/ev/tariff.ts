/**
 * Electricity tariff helpers: real-bill rate derivation, slab (telescopic)
 * costing, and indicative state presets. Pure functions — no Firebase, no DOM —
 * so they are unit-testable under `node --test`.
 *
 * Indian domestic bills = energy charge (slab-wise per unit) + fixed/demand
 * charge + electricity duty/surcharges. This module offers two honest ways to
 * capture an *effective* per-unit rate for a home charger:
 *   1. Bill mode: enter your last bill's total amount & total units → you get
 *      ₹/unit = amount / units. This includes fixed charges spread over units,
 *      which is exactly what a charge costs you at the margin.
 *   2. Slab mode: enter a slab table → the marginal/average rate for your
 *      monthly usage is computed telescopically.
 */

export interface Slab {
  /** Upper bound of this slab in units. Use Infinity for the last slab. */
  upTo: number;
  /** Energy charge in ₹ per unit for this slab. */
  rate: number;
}

/**
 * Derives the effective ₹/unit from a real bill (amount ÷ units).
 * Returns null for missing/invalid inputs so callers can fall back safely.
 */
export function effectiveRateFromBill(
  billAmount: number | null | undefined,
  billUnits: number | null | undefined
): number | null {
  if (
    billAmount === null ||
    billAmount === undefined ||
    billUnits === null ||
    billUnits === undefined ||
    Number.isNaN(billAmount) ||
    Number.isNaN(billUnits) ||
    billUnits <= 0 ||
    billAmount < 0
  ) {
    return null;
  }
  return round(billAmount / billUnits, 2);
}

/**
 * Telescopic (progressive) slab cost for a given number of units.
 * Slabs must be ascending by `upTo`; the last slab should use Infinity.
 * Invalid/empty slab tables fall back to `fallbackRate`.
 */
export function slabEnergyCost(
  units: number,
  slabs: Slab[] | undefined | null,
  fallbackRate: number = 0
): number {
  if (!units || units <= 0) return 0;
  if (!slabs || slabs.length === 0) return round(units * fallbackRate, 2);

  let remaining = units;
  let prevUpTo = 0;
  let total = 0;

  for (const slab of slabs) {
    if (remaining <= 0) break;
    const slabWidth = slab.upTo === Infinity ? remaining : slab.upTo - prevUpTo;
    if (slabWidth <= 0) continue;
    const unitsInSlab = Math.min(remaining, slabWidth);
    total += unitsInSlab * slab.rate;
    remaining -= unitsInSlab;
    prevUpTo = slab.upTo;
  }

  // Units beyond the last finite slab (no Infinity slab supplied)
  if (remaining > 0) {
    total += remaining * slabs[slabs.length - 1].rate;
  }
  return round(total, 2);
}

/**
 * Average ₹/unit implied by a slab table at a given monthly usage.
 * This is the rate to use for charging cost when your bill's marginal
 * units fall across several slabs.
 */
export function averageRateForSlab(
  units: number,
  slabs: Slab[] | undefined | null,
  fallbackRate: number = 0
): number {
  if (!units || units <= 0) return fallbackRate;
  const cost = slabEnergyCost(units, slabs, fallbackRate);
  return round(cost / units, 2);
}

/**
 * Marginal ₹/unit (the slab the *next* unit falls into) — useful for
 * "what does one more charge cost me?" at high usage levels.
 */
export function marginalRateForSlab(
  units: number,
  slabs: Slab[] | undefined | null,
  fallbackRate: number = 0
): number {
  if (!slabs || slabs.length === 0) return fallbackRate;
  const sorted = [...slabs].sort((a, b) => a.upTo - b.upTo);
  for (const slab of sorted) {
    if (units < slab.upTo) return slab.rate;
  }
  return sorted[sorted.length - 1].rate;
}

/**
 * Indicative domestic slab presets by state (energy charge ₹/unit only).
 * These are *starting points to edit against your own bill* — DISCOM tariffs
 * revise slabs, fixed charges and subsidies vary household to household.
 * Each preset carries a note so the UI can show the caveat honestly.
 */
export interface StateTariffPreset {
  id: string;
  label: string;
  slabs: Slab[];
  /** Typical fixed/demand charge note, shown verbatim in the UI. */
  fixedChargeNote: string;
}

export const STATE_TARIFF_PRESETS: StateTariffPreset[] = [
  {
    id: "delhi",
    label: "Delhi (BSES / TPDDL)",
    slabs: [
      { upTo: 200, rate: 3.0 },
      { upTo: 400, rate: 4.5 },
      { upTo: 800, rate: 6.5 },
      { upTo: Infinity, rate: 8.0 },
    ],
    fixedChargeNote:
      "Plus a fixed charge per kW of sanctioned load. Subsidy applies up to 200 units for eligible households.",
  },
  {
    id: "karnataka",
    label: "Karnataka (BESCOM)",
    slabs: [
      { upTo: 50, rate: 2.95 },
      { upTo: 100, rate: 4.1 },
      { upTo: 200, rate: 5.25 },
      { upTo: 300, rate: 6.25 },
      { upTo: Infinity, rate: 7.25 },
    ],
    fixedChargeNote: "Plus a fixed charge of about ₹110 per month for domestic LT-1 connections.",
  },
  {
    id: "maharashtra",
    label: "Maharashtra (MSEDCL)",
    slabs: [
      { upTo: 100, rate: 4.19 },
      { upTo: 300, rate: 9.92 },
      { upTo: 500, rate: 11.07 },
      { upTo: Infinity, rate: 12.3 },
    ],
    fixedChargeNote: "Plus a fixed charge of about ₹130 per month, plus electricity duty.",
  },
  {
    id: "tamilnadu",
    label: "Tamil Nadu (TNEB)",
    slabs: [
      { upTo: 100, rate: 0 },
      { upTo: 200, rate: 2.25 },
      { upTo: 400, rate: 4.5 },
      { upTo: 500, rate: 6.0 },
      { upTo: Infinity, rate: 8.0 },
    ],
    fixedChargeNote:
      "First 100 units are free for domestic consumers using up to 500 units a month (conditions apply).",
  },
  {
    id: "gujarat",
    label: "Gujarat (MGVCL / DGVCL)",
    slabs: [
      { upTo: 50, rate: 1.75 },
      { upTo: 80, rate: 3.2 },
      { upTo: 150, rate: 4.5 },
      { upTo: Infinity, rate: 6.6 },
    ],
    fixedChargeNote: "Plus a fixed charge of about ₹45 per month.",
  },
  {
    id: "kerala",
    label: "Kerala (KSEB)",
    slabs: [
      { upTo: 40, rate: 3.15 },
      { upTo: 50, rate: 4.0 },
      { upTo: 100, rate: 5.15 },
      { upTo: 150, rate: 6.5 },
      { upTo: 200, rate: 7.2 },
      { upTo: 250, rate: 7.75 },
      { upTo: Infinity, rate: 8.2 },
    ],
    fixedChargeNote: "Telescopic slabs; plus a small fixed charge per month.",
  },
  {
    id: "up",
    label: "Uttar Pradesh (UPPCL)",
    slabs: [
      { upTo: 100, rate: 3.5 },
      { upTo: 150, rate: 4.0 },
      { upTo: 300, rate: 5.0 },
      { upTo: Infinity, rate: 5.5 },
    ],
    fixedChargeNote: "Plus a fixed charge of about ₹110 per month for a 1 kW domestic load.",
  },
];

function round(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}
