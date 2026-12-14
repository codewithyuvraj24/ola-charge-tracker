"use client";

/**
 * Public demo — the real dashboard/calendar/battery views prefilled with
 * sample charges. No sign-up, no Firebase, nothing saved. Sample numbers
 * come from the same calculateSession() engine the real app uses.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { calculateSession, computeBatteryHealth, computeDashboardStats } from "@/lib/ev/calculations";
import { formatCurrency, formatNumber, formatDate } from "@/lib/utils";
import { ChargePulseButton } from "@/components/shared/uiverse";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";

interface DemoSession {
  id: string;
  date: Date;
  startPercentage: number;
  endPercentage: number;
  addedPercentage: number;
  gridUnits: number;
  totalCost: number;
  electricityRate: number;
  location: string;
  distanceTravelled?: number;
}

const BATTERY_KWH = 4;
const CHARGING_LOSS = 10;

const SAMPLE_PLAN: { daysAgo: number; start: number; end: number; rate: number; location: string; km: number }[] = [
  { daysAgo: 2, start: 20, end: 80, rate: 6.5, location: "Home", km: 42 },
  { daysAgo: 6, start: 25, end: 100, rate: 6.5, location: "Home", km: 58 },
  { daysAgo: 11, start: 30, end: 85, rate: 0, location: "Office", km: 44 },
  { daysAgo: 16, start: 15, end: 80, rate: 18, location: "Ola Hypercharger", km: 51 },
  { daysAgo: 22, start: 20, end: 100, rate: 6.5, location: "Home", km: 63 },
  { daysAgo: 29, start: 35, end: 90, rate: 6.5, location: "Home", km: 40 },
  { daysAgo: 37, start: 10, end: 100, rate: 6.5, location: "Home", km: 71 },
  { daysAgo: 45, start: 28, end: 82, rate: 0, location: "Office", km: 47 },
];

function buildDemoSessions(): DemoSession[] {
  return SAMPLE_PLAN.map((p, i) => {
    const date = new Date();
    date.setDate(date.getDate() - p.daysAgo);
    const calc = calculateSession(p.start, p.end, BATTERY_KWH, p.rate, CHARGING_LOSS);
    return {
      id: `demo-${i}`,
      date,
      startPercentage: p.start,
      endPercentage: p.end,
      addedPercentage: calc.addedPercentage,
      gridUnits: calc.gridUnits,
      totalCost: calc.totalCost,
      electricityRate: p.rate,
      location: p.location,
      distanceTravelled: p.km,
    };
  });
}

export default function DemoPage() {
  const sessions = useMemo(buildDemoSessions, []);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const visible = sessions.filter((s) => !deletedIds.includes(s.id));

  const statsInput = useMemo(
    () =>
      visible.map((s) => ({
        gridUnits: s.gridUnits,
        totalCost: s.totalCost,
        addedPercentage: s.addedPercentage,
        distanceTravelled: s.distanceTravelled,
        startPercentage: s.startPercentage,
        endPercentage: s.endPercentage,
        location: s.location,
      })),
    [visible]
  );
  const stats = useMemo(() => computeDashboardStats(statsInput as any), [statsInput]);
  const battery = useMemo(() => computeBatteryHealth(statsInput as any), [statsInput]);

  const monthSpend = useMemo(() => {
    const now = new Date();
    return visible
      .filter((s) => s.date.getMonth() === now.getMonth() && s.date.getFullYear() === now.getFullYear())
      .reduce((a, s) => a + s.totalCost, 0);
  }, [visible]);

  const petrolSaved = useMemo(() => {
    const petrolCost = (stats.totalDistance / 45) * 105;
    return petrolCost - stats.totalExpenditure;
  }, [stats]);

  const handleDemoDelete = (s: DemoSession) => {
    setDeletedIds((prev) => [...prev, s.id]);
    toast.success("Demo log removed", {
      action: {
        label: "Undo",
        onClick: () => setDeletedIds((prev) => prev.filter((id) => id !== s.id)),
      },
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Demo banner */}
      <div className="border-b border-border sticky top-0 z-50 bg-background">
        <div className="max-w-3xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm">
            <span className="font-medium">Demo — sample data, nothing saved.</span>
            <span className="hidden sm:inline text-muted-foreground"> Try deleting a log, with undo.</span>
          </p>
          <Link href="/register">
            <Button size="sm" className="h-9 text-xs gap-1.5">
              Create my free logbook
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Demo scooter · Ola S1 Pro · 4 kWh · home rate ₹6.50/unit</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Charging overview</h1>
          <p className="text-sm text-muted-foreground">Sample charges from the last 45 days.</p>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-center sm:text-left">
          <div className="rounded-xl border border-border px-3 py-3.5">
            <div className="text-[11px] text-muted-foreground">This month</div>
            <div className="text-lg sm:text-xl font-semibold font-mono-num mt-0.5">{formatCurrency(monthSpend)}</div>
          </div>
          <div className="rounded-xl border border-border px-3 py-3.5">
            <div className="text-[11px] text-muted-foreground">Per kilometre</div>
            <div className="text-lg sm:text-xl font-semibold font-mono-num mt-0.5">
              {stats.costPerKm !== null ? `${formatCurrency(stats.costPerKm)}/km` : "—"}
            </div>
          </div>
          <div className="rounded-xl border border-border px-3 py-3.5">
            <div className="text-[11px] text-muted-foreground">Saved vs petrol</div>
            <div className="text-lg sm:text-xl font-semibold font-mono-num mt-0.5 text-primary">{formatCurrency(petrolSaved)}</div>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground -mt-4">
          Petrol comparison at ₹105/litre and 45 km/litre. {formatNumber(stats.totalDistance, 0)} km tracked.
        </p>

        <Tabs defaultValue="logbook" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3 h-11">
            <TabsTrigger value="logbook" className="text-xs sm:text-sm">Charges</TabsTrigger>
            <TabsTrigger value="calendar" className="text-xs sm:text-sm">Calendar</TabsTrigger>
            <TabsTrigger value="battery" className="text-xs sm:text-sm">Battery health</TabsTrigger>
          </TabsList>

          <TabsContent value="logbook">
            {visible.length === 0 ? (
              <Card className="border-border text-center">
                <CardContent className="py-10 space-y-2">
                  <p className="font-medium text-sm">You deleted every demo log</p>
                  <p className="text-xs text-muted-foreground">Refresh the page to bring the sample data back.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="divide-y divide-border border border-border rounded-xl">
                {visible.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <div className="font-medium font-mono-num text-sm">
                        {s.startPercentage}% → {s.endPercentage}%
                        <span className="text-muted-foreground font-normal"> (+{s.addedPercentage}%)</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {formatDate(s.date)} · {s.location} · {formatNumber(s.gridUnits, 2)} units
                        {s.distanceTravelled ? ` · ${s.distanceTravelled} km` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-semibold font-mono-num text-sm">
                        {s.electricityRate === 0 ? "Free" : formatCurrency(s.totalCost)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-9 text-xs text-muted-foreground"
                        onClick={() => handleDemoDelete(s)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="calendar" className="space-y-3">
            <div>
              <h2 className="text-base font-semibold">
                {new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Days with a charge show the day&apos;s cost. In the real app you can tap any day to
                view or add a log.
              </p>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground font-medium mb-1">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-1">{d.slice(0, 2)}</div>
              ))}
            </div>
            <CalendarGrid sessions={visible} />
          </TabsContent>

          <TabsContent value="battery" className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 text-center sm:text-left">
              <HealthCard label="Charge cycles" value={formatNumber(battery.equivalentCycles, 1)} note="Full-pack equivalents" />
              <HealthCard label="Charged to 100%" value={`${battery.fullCharges} (${formatNumber(battery.fullChargePct, 0)}%)`} note="Of all charges" />
              <HealthCard label="Fast / public" value={`${battery.fastCharges} (${formatNumber(battery.fastChargePct, 0)}%)`} note="At public chargers" />
              <HealthCard label="Run down to ≤15%" value={`${battery.deepDischarges} (${formatNumber(battery.deepDischargePct, 0)}%)`} note="Deep discharges" />
            </div>

            <Card className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Where this scooter charges</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {battery.byLocation.map((row) => (
                  <div key={row.type} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{row.type}</span>
                      <span className="text-muted-foreground font-mono-num">
                        {row.sessions} charges · {formatNumber(row.pct, 0)}%
                      </span>
                    </div>
                    <Progress value={row.pct} className="h-1.5" />
                  </div>
                ))}
                <p className="text-[11px] text-muted-foreground pt-1">
                  Average top-up +{formatNumber(battery.averageDepthPct, 0)}% — usually starting around{" "}
                  {formatNumber(battery.averageStartPct, 0)}% and ending around{" "}
                  {formatNumber(battery.averageEndPct, 0)}%.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* CTA */}
        <section className="text-center space-y-3 pb-6">
          <h2 className="text-xl font-semibold">This could be your real garage.</h2>
          <p className="text-sm text-muted-foreground">
            Free forever — unlimited scooters, charges and exports. No card, no trial countdown.
          </p>
          <Link href="/register" className="inline-block w-full sm:w-auto">
            <ChargePulseButton size="lg" className="w-full sm:w-auto">
              <span>Start my free logbook</span>
              <ArrowRight className="h-4 w-4" />
            </ChargePulseButton>
          </Link>
        </section>
      </main>
    </div>
  );
}

function HealthCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-border px-3 py-3.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-lg sm:text-xl font-semibold font-mono-num mt-0.5">{value}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{note}</div>
    </div>
  );
}

function CalendarGrid({ sessions }: { sessions: DemoSession[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const byDay = new Map<number, DemoSession[]>();
  for (const s of sessions) {
    if (s.date.getMonth() === month && s.date.getFullYear() === year) {
      const arr = byDay.get(s.date.getDate()) || [];
      arr.push(s);
      byDay.set(s.date.getDate(), arr);
    }
  }

  const cells: React.ReactNode[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(<div key={`empty-${i}`} />);
  for (let day = 1; day <= daysInMonth; day++) {
    const daySessions = byDay.get(day) || [];
    const total = daySessions.reduce((a, s) => a + s.totalCost, 0);
    const isToday = day === now.getDate();
    cells.push(
      <div
        key={day}
        className={`rounded-lg border p-1.5 min-h-[48px] text-left ${
          daySessions.length > 0 ? "border-primary/40 bg-primary/5" : "border-border"
        } ${isToday ? "ring-1 ring-primary" : ""}`}
      >
        <div className="text-[11px] font-medium font-mono-num">{day}</div>
        {daySessions.length > 0 && (
          <div className="text-[10px] font-mono-num text-primary font-semibold">
            {total === 0 ? "Free" : formatCurrency(total)}
          </div>
        )}
      </div>
    );
  }
  return <div className="grid grid-cols-7 gap-1">{cells}</div>;
}
