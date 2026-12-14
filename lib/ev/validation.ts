/**
 * Framework-free session input validation shared by every log/edit form.
 * Returns a field → message map so UIs can render inline errors next to
 * the offending input instead of a single toast. Pure function — no DOM,
 * no Firebase — so it is unit-testable under `node --test`.
 */

export interface SessionInputValues {
  startPercentage: number | null;
  endPercentage: number | null;
  /** Electricity rate ₹/kWh. 0 is valid (free office/public charging). */
  electricityRate: number | null;
  startOdometer?: number | null;
  endOdometer?: number | null;
}

export type SessionFieldErrors = Partial<
  Record<
    "startPercentage" | "endPercentage" | "electricityRate" | "startOdometer" | "endOdometer",
    string
  >
>;

export interface SessionValidationResult {
  valid: boolean;
  errors: SessionFieldErrors;
}

export function validateSessionInput(values: SessionInputValues): SessionValidationResult {
  const errors: SessionFieldErrors = {};
  const { startPercentage: start, endPercentage: end, electricityRate: rate } = values;
  const startOdo = values.startOdometer ?? null;
  const endOdo = values.endOdometer ?? null;

  // ── Battery percentages ──────────────────────────────────────────────
  if (start === null || Number.isNaN(start)) {
    errors.startPercentage = "Enter the battery % you started charging at.";
  } else if (start < 0 || start > 100) {
    errors.startPercentage = "Battery % must be between 0 and 100.";
  }

  if (end === null || Number.isNaN(end)) {
    errors.endPercentage = "Enter the battery % you finished charging at.";
  } else if (end < 0 || end > 100) {
    errors.endPercentage = "Battery % must be between 0 and 100.";
  }

  if (
    errors.startPercentage === undefined &&
    errors.endPercentage === undefined &&
    start !== null &&
    end !== null &&
    end <= start
  ) {
    errors.endPercentage = "End battery % must be higher than start battery % — a charge only adds range.";
  }

  // ── Electricity rate ─────────────────────────────────────────────────
  if (rate === null || Number.isNaN(rate)) {
    errors.electricityRate = "Enter your electricity rate (₹ per unit), or 0 for free charging.";
  } else if (rate < 0) {
    errors.electricityRate = "Rate can't be negative.";
  } else if (rate > 500) {
    errors.electricityRate = "That rate looks far too high — please double-check your bill.";
  }

  // ── Odometers ────────────────────────────────────────────────────────
  if (startOdo !== null && !Number.isNaN(startOdo) && startOdo < 0) {
    errors.startOdometer = "Odometer can't be negative.";
  }
  if (endOdo !== null && !Number.isNaN(endOdo) && endOdo < 0) {
    errors.endOdometer = "Odometer can't be negative.";
  }
  if (
    errors.startOdometer === undefined &&
    errors.endOdometer === undefined &&
    startOdo !== null &&
    endOdo !== null &&
    !Number.isNaN(startOdo) &&
    !Number.isNaN(endOdo) &&
    endOdo < startOdo
  ) {
    errors.endOdometer = "End km is less than start km — the odometer can't go backwards. Please check the readings.";
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Plain-language summary of the first validation error, for toasts/callouts
 * that can't show per-field messages.
 */
export function firstValidationError(result: SessionValidationResult): string | null {
  const order: (keyof SessionFieldErrors)[] = [
    "startPercentage",
    "endPercentage",
    "electricityRate",
    "startOdometer",
    "endOdometer",
  ];
  for (const key of order) {
    if (result.errors[key]) return result.errors[key] ?? null;
  }
  return null;
}
