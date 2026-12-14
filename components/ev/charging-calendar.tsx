"use client";

import { useMemo, useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import {
  getCalendarGridDays,
  getMonthTotals,
  groupSessionsByDate,
  toDateKey,
} from "@/lib/ev/calendar";
import type { ChargingSession } from "@/lib/ev/types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface ChargingCalendarProps {
  sessions: ChargingSession[];
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  currency?: string;
  compact?: boolean;
  className?: string;
}

export function ChargingCalendar({
  sessions,
  selectedDate,
  onSelectDate,
  currency = "₹",
  compact = false,
  className,
}: ChargingCalendarProps) {
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  // Sync displayed month when parent jumps to a different date
  useEffect(() => {
    setViewYear(selectedDate.getFullYear());
    setViewMonth(selectedDate.getMonth());
  }, [selectedDate]);

  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const selectedKey = useMemo(() => toDateKey(selectedDate), [selectedDate]);

  const gridDays = useMemo(
    () => getCalendarGridDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const groupedByDate = useMemo(() => groupSessionsByDate(sessions), [sessions]);

  const monthTotals = useMemo(
    () => getMonthTotals(sessions, viewYear, viewMonth),
    [sessions, viewYear, viewMonth]
  );

  const monthTitle = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    const normalized = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
    setViewYear(normalized.getFullYear());
    setViewMonth(normalized.getMonth());
    onSelectDate(normalized);
  };

  return (
    <div className={cn("space-y-3", className)}>
      {/* Month Navigation & Monthly Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 ios-touch"
            onClick={goPrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-sm sm:text-base font-bold tracking-tight min-w-[140px] text-center">
            {monthTitle}
          </h2>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8 ios-touch"
            onClick={goNextMonth}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={goToday}
            className="h-8 px-2.5 text-xs text-primary font-medium"
          >
            Today
          </Button>
        </div>

        {!compact && (
          <div className="flex items-center gap-1.5 text-xs">
            <Badge variant="secondary" className="font-mono-num text-[11px]">
              {monthTotals.count} {monthTotals.count === 1 ? "log" : "logs"}
            </Badge>
            <Badge variant="outline" className="font-mono-num text-[11px]">
              {formatNumber(monthTotals.totalUnits, 1)} kWh
            </Badge>
            <Badge variant="outline" className="font-mono-num text-[11px] text-primary border-primary/30">
              {formatCurrency(monthTotals.totalCost, currency)}
            </Badge>
          </div>
        )}
      </div>

      {/* Day of Week Header */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {gridDays.map((cell) => {
          const summary = groupedByDate[cell.key];
          const isToday = cell.key === todayKey;
          const isSelected = cell.key === selectedKey;
          const hasLogs = !!summary && summary.sessions.length > 0;

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => {
                onSelectDate(cell.date);
                if (!cell.inCurrentMonth) {
                  setViewYear(cell.date.getFullYear());
                  setViewMonth(cell.date.getMonth());
                }
              }}
              aria-label={`Select ${cell.date.toDateString()}${
                hasLogs ? ` (${summary.sessions.length} charging logs)` : ""
              }`}
              aria-pressed={isSelected}
              className={cn(
                "group relative flex flex-col justify-between rounded-lg border text-left transition-all ios-touch",
                compact ? "h-11 sm:h-12 p-1.5" : "min-h-[64px] sm:min-h-[76px] p-1.5 sm:p-2",
                cell.inCurrentMonth
                  ? "bg-card/70 border-border/70 hover:border-primary/50 hover:bg-card"
                  : "bg-muted/20 border-transparent text-muted-foreground/50 hover:bg-muted/40",
                hasLogs && cell.inCurrentMonth && "border-primary/30 bg-primary/[0.04]",
                isSelected && "border-primary bg-primary/15 ring-2 ring-primary/30 shadow-sm",
                isToday && !isSelected && "ring-1 ring-primary/60"
              )}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={cn(
                    "text-xs font-mono-num leading-none",
                    isToday
                      ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-[11px]"
                      : isSelected
                      ? "font-bold text-primary"
                      : cell.inCurrentMonth
                      ? "font-medium text-foreground"
                      : "text-muted-foreground/60"
                  )}
                >
                  {cell.dayNumber}
                </span>

                {!compact && !hasLogs && cell.inCurrentMonth && (
                  <Plus className="h-3 w-3 text-muted-foreground/0 group-hover:text-primary/70 transition-colors" />
                )}

                {hasLogs && (
                  <span
                    className={cn(
                      "inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground font-mono-num font-bold",
                      compact ? "h-1.5 w-1.5" : "h-4 min-w-[16px] px-1 text-[9px]"
                    )}
                  >
                    {!compact && summary.sessions.length}
                  </span>
                )}
              </div>

              {!compact && hasLogs && (
                <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                  <div className="hidden sm:flex items-center gap-0.5 text-[10px] font-mono-num font-semibold text-primary truncate">
                    <Zap className="h-2.5 w-2.5 shrink-0 fill-current" />
                    <span className="truncate">{formatCurrency(summary.totalCost, currency)}</span>
                  </div>
                  <div className="sm:hidden h-1 w-full rounded-full bg-primary/60" />
                  <div className="hidden sm:block text-[9px] font-mono-num text-muted-foreground truncate">
                    +{summary.totalAdded}%
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

