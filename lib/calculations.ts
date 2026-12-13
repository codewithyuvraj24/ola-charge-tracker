import type {
  BatteryHealth,
  CalculatedValues,
  ChargingSession,
  DashboardStats,
  LocationBreakdown,
  LocationType,
  MonthlyData,
  SessionChartData,
} from "./types";
import { locationTypeOf } from "./locations.ts";
import { effectiveRateFromBill } from "./tariff.ts";

/**
 * The home-charging rate to use by default: the rider's real-bill effective
 * rate (bill amount ÷ bill units, fixed charges included) when they have
 * entered one, otherwise their scooter's flat rate. Pure & testable.
 */
export function effectiveHomeRate(
  bill: { lastBillAmount?: number | null; lastBillUnits?: number | null } | null | undefined,
  scooterRate: number
): number {
  const fromBill = effectiveRateFromBill(bill?.lastBillAmount, bill?.lastBillUnits);
  return fromBill !== null ? fromBill : scooterRate;
}

/**
 * Core calculation engine for charging sessions.
 *   batteryEnergy = ((endPct - startPct) / 100) × batteryCapacity
 *   gridEnergy    = batteryEnergy / (1 - chargingLoss / 100)
 *   chargingCost  = gridEnergy × electricityRate
 */
export function calculateSession(
  startPercentage: number,
  endPercentage: number,
  batteryCapacity: number,
  electricityRate: number,
  chargingLoss: number,
  startOdometer?: number,
  endOdometer?: number
): CalculatedValues {
  const addedPercentage = endPercentage - startPercentage;
  const energyStored = (addedPercentage / 100) * batteryCapacity;
  const lossFactor = 1 - chargingLoss / 100;
  const gridUnits = lossFactor > 0 ? energyStored / lossFactor : energyStored;
  const totalCost = gridUnits * electricityRate;

  let distanceTravelled: number | undefined;
  if (
    startOdometer !== undefined &&
    endOdometer !== undefined &&
    startOdometer > 0 &&
    endOdometer > 0
  ) {
    distanceTravelled = endOdometer - startOdometer;
    if (distanceTravelled < 0) distanceTravelled = undefined;
  }

  return {
    addedPercentage: round(addedPercentage, 2),
    energyStored: round(energyStored, 4),
    gridUnits: round(gridUnits, 4),
    totalCost: round(totalCost, 2),
    distanceTravelled: distanceTravelled !== undefined ? round(distanceTravelled, 1) : undefined,
  };
}

export function computeDashboardStats(sessions: ChargingSession[]): DashboardStats {
  if (sessions.length === 0) {
    return {
      totalSessions: 0,
      totalElectricity: 0,
      totalExpenditure: 0,
      averageCost: 0,
      averageAdded: 0,
      equivalentCycles: 0,
      totalDistance: 0,
      costPerKm: null,
      kmPerKwh: null,
    };
  }

  const totalSessions = sessions.length;
  const totalElectricity = sessions.reduce((sum, s) => sum + s.gridUnits, 0);
  const totalExpenditure = sessions.reduce((sum, s) => sum + s.totalCost, 0);
  const averageCost = totalExpenditure / totalSessions;
  const totalAddedPct = sessions.reduce((sum, s) => sum + s.addedPercentage, 0);
  const averageAdded = totalAddedPct / totalSessions;
  const equivalentCycles = totalAddedPct / 100;
  const totalDistance = sessions.reduce((sum, s) => sum + (s.distanceTravelled ?? 0), 0);
  const costPerKm = totalDistance > 0 ? totalExpenditure / totalDistance : null;

  // Efficiency computed strictly over odometer-tracked sessions for accuracy
  const odoSessions = sessions.filter((s) => (s.distanceTravelled ?? 0) > 0 && s.gridUnits > 0);
  const odoDistance = odoSessions.reduce((sum, s) => sum + (s.distanceTravelled ?? 0), 0);
  const odoGridUnits = odoSessions.reduce((sum, s) => sum + s.gridUnits, 0);
  const kmPerKwh = odoDistance > 0 && odoGridUnits > 0 ? odoDistance / odoGridUnits : null;

  return {
    totalSessions,
    totalElectricity: round(totalElectricity, 2),
    totalExpenditure: round(totalExpenditure, 2),
    averageCost: round(averageCost, 2),
    averageAdded: round(averageAdded, 1),
    equivalentCycles: round(equivalentCycles, 2),
    totalDistance: round(totalDistance, 1),
    costPerKm: costPerKm !== null ? round(costPerKm, 2) : null,
    kmPerKwh: kmPerKwh !== null ? round(kmPerKwh, 1) : null,
  };
}

export function computeMonthlyData(sessions: ChargingSession[]): MonthlyData[] {
  const map = new Map<string, MonthlyData>();

  for (const s of sessions) {
    const d = s.date.toDate();
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });

    if (!map.has(key)) {
      map.set(key, { month: label, expenditure: 0, electricity: 0, sessions: 0 });
    }
    const entry = map.get(key)!;
    entry.expenditure = round(entry.expenditure + s.totalCost, 2);
    entry.electricity = round(entry.electricity + s.gridUnits, 2);
    entry.sessions += 1;
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);
}

export function computeSessionChartData(sessions: ChargingSession[]): SessionChartData[] {
  return [...sessions]
    .sort((a, b) => a.date.toMillis() - b.date.toMillis())
    .map((s) => ({
      date: s.date.toDate().toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      cost: round(s.totalCost, 2),
      added: s.addedPercentage,
      gridUnits: round(s.gridUnits, 2),
    }));
}

export function computeLocationData(sessions: ChargingSession[]): LocationBreakdown[] {
  const map = new Map<string, LocationBreakdown>();

  for (const s of sessions) {
    const loc = (s.location || "Home").trim() || "Home";
    if (!map.has(loc)) {
      map.set(loc, { location: loc, expenditure: 0, electricity: 0, sessions: 0 });
    }
    const entry = map.get(loc)!;
    entry.expenditure = round(entry.expenditure + s.totalCost, 2);
    entry.electricity = round(entry.electricity + s.gridUnits, 2);
    entry.sessions += 1;
  }

  return Array.from(map.values()).sort((a, b) => b.expenditure - a.expenditure);
}

/**
 * Battery-health summary derived purely from logged charge windows.
 * Honest about its limits: it sees start/end % and location, not true
 * cell temperature or DC fast-charge power — so "fast charges" means
 * charges logged at a public/fast location, which is the closest proxy
 * the logbook has. UI copy should say so.
 */
export function computeBatteryHealth(sessions: ChargingSession[]): BatteryHealth {
  const total = sessions.length;
  const pct = (n: number) => (total > 0 ? round((n / total) * 100, 1) : 0);

  let fullCharges = 0;
  let fastCharges = 0;
  let publicCharges = 0;
  let deepDischarges = 0;
  let totalAdded = 0;
  let totalStart = 0;
  let totalEnd = 0;
  const byLoc = new Map<LocationType, number>();

  for (const s of sessions) {
    if (s.endPercentage >= 100) fullCharges += 1;
    if (s.startPercentage <= 15) deepDischarges += 1;

    const type = locationTypeOf(s.location);
    byLoc.set(type, (byLoc.get(type) ?? 0) + 1);
    if (type === "Public Charger") {
      publicCharges += 1;
      fastCharges += 1;
    }

    totalAdded += s.addedPercentage;
    totalStart += s.startPercentage;
    totalEnd += s.endPercentage;
  }

  const byLocation = (["Home", "Office", "Public Charger", "Other"] as LocationType[])
    .map((type) => ({
      type,
      sessions: byLoc.get(type) ?? 0,
      pct: pct(byLoc.get(type) ?? 0),
    }))
    .filter((row) => row.sessions > 0);

  return {
    totalSessions: total,
    equivalentCycles: round(totalAdded / 100, 2),
    fullCharges,
    fullChargePct: pct(fullCharges),
    fastCharges,
    fastChargePct: pct(fastCharges),
    publicCharges,
    deepDischarges,
    deepDischargePct: pct(deepDischarges),
    averageStartPct: total > 0 ? round(totalStart / total, 1) : 0,
    averageEndPct: total > 0 ? round(totalEnd / total, 1) : 0,
    averageDepthPct: total > 0 ? round(totalAdded / total, 1) : 0,
    byLocation,
  };
}

export function computeEvVsPetrolSavings(
  totalDistanceKm: number,
  totalEvCost: number,
  petrolPrice: number = 105,
  petrolMileage: number = 45
) {
  if (totalDistanceKm <= 0 || petrolMileage <= 0 || petrolPrice <= 0) {
    return { petrolCost: 0, netSavings: 0, hasDistance: false };
  }
  const petrolCost = round((totalDistanceKm / petrolMileage) * petrolPrice, 2);
  const netSavings = round(petrolCost - totalEvCost, 2);
  return { petrolCost, netSavings, hasDistance: true };
}

function round(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}
