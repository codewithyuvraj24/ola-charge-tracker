import type { ChargingSession } from "./types.ts";
import { toLocalDateInputValue } from "../utils.ts";

export interface CalendarDayCell {
  date: Date;
  key: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export interface DaySessionSummary {
  sessions: ChargingSession[];
  totalCost: number;
  totalUnits: number;
  totalAdded: number;
}

export interface MonthTotals {
  count: number;
  totalCost: number;
  totalUnits: number;
}

/**
 * Returns local YYYY-MM-DD key for grouping charging sessions by calendar day.
 */
export function toDateKey(date: Date): string {
  return toLocalDateInputValue(date);
}

/**
 * Builds a complete Sunday–Saturday calendar grid (35 or 42 cells) for a given month.
 * @param year Full year (e.g. 2026)
 * @param month Zero-indexed month (0 = January, 11 = December)
 */
export function getCalendarGridDays(year: number, month: number): CalendarDayCell[] {
  const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
  const lastOfMonth = new Date(year, month + 1, 0, 12, 0, 0, 0);

  const startOffset = firstOfMonth.getDay(); // 0 (Sun) .. 6 (Sat)
  const totalDaysInMonth = lastOfMonth.getDate();
  const totalCells = Math.ceil((startOffset + totalDaysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, month, 1 - startOffset + i, 12, 0, 0, 0);
    cells.push({
      date: cellDate,
      key: toDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === month && cellDate.getFullYear() === year,
    });
  }

  return cells;
}

/**
 * Groups charging sessions by local calendar date key (YYYY-MM-DD).
 */
export function groupSessionsByDate(
  sessions: ChargingSession[]
): Record<string, DaySessionSummary> {
  const grouped: Record<string, DaySessionSummary> = {};

  for (const session of sessions) {
    const key = toDateKey(session.date.toDate());
    if (!grouped[key]) {
      grouped[key] = {
        sessions: [],
        totalCost: 0,
        totalUnits: 0,
        totalAdded: 0,
      };
    }
    grouped[key].sessions.push(session);
    grouped[key].totalCost += session.totalCost;
    grouped[key].totalUnits += session.gridUnits;
    grouped[key].totalAdded += session.addedPercentage;
  }

  return grouped;
}

/**
 * Summarizes charging count, cost, and grid units for a specific month.
 */
export function getMonthTotals(
  sessions: ChargingSession[],
  year: number,
  month: number
): MonthTotals {
  let count = 0;
  let totalCost = 0;
  let totalUnits = 0;

  for (const session of sessions) {
    const d = session.date.toDate();
    if (d.getFullYear() === year && d.getMonth() === month) {
      count += 1;
      totalCost += session.totalCost;
      totalUnits += session.gridUnits;
    }
  }

  return { count, totalCost, totalUnits };
}
