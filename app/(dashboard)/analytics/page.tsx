"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useAuth } from "@/providers/auth-provider";
import { useScooter } from "@/providers/scooter-provider";
import {
  computeDashboardStats,
  computeMonthlyData,
  computeLocationData,
  computeEvVsPetrolSavings,
  computeBatteryHealth,
} from "@/lib/ev/calculations";
import { formatCurrency, formatNumber, getDateRange } from "@/lib/utils";
import type { DateFilter } from "@/lib/ev/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  TrendingUp,
  Zap,
  Wallet,
  BarChart3,
  Flame,
  MapPin,
  Settings,
  ArrowRight,
  BatteryCharging,
  RefreshCw,
  Gauge,
} from "lucide-react";

const AnalyticsCharts = dynamic(
  () => import("@/components/ev/analytics-charts").then((m) => m.AnalyticsCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    ),
  }
);

const SIMPLE_TIMEFRAMES: { label: string; value: DateFilter }[] = [
  { label: "Last 30 Days", value: "30d" },
  { label: "Last 3 Months", value: "3m" },
  { label: "All Time", value: "all" },
];

export default function AnalyticsPage() {
  const { userProfile } = useAuth();
  const {
    scooter,
    scooters,
    viewAllVehicles,
    sessions: allSessions,
    loadingSessions: loading,
  } = useScooter();
  const currency = userProfile?.currency || "₹";
  const petrolPrice = userProfile?.petrolPrice ?? 105;
  const petrolMileage = userProfile?.petrolMileage ?? 45;

  const [dateFilter, setDateFilter] = useState<DateFilter>("all");

  const sessions = useMemo(() => {
    if (dateFilter === "all") return allSessions;
    const { start, end } = getDateRange(dateFilter);
    const startMs = start.getTime();
    const endMs = end.getTime();
    return allSessions.filter((s) => {
      const ms = s.date.toDate().getTime();
      return ms >= startMs && ms <= endMs;
    });
  }, [allSessions, dateFilter]);

  const stats = useMemo(() => computeDashboardStats(sessions), [sessions]);
  const monthlyData = useMemo(() => computeMonthlyData(sessions), [sessions]);
  const locationData = useMemo(() => computeLocationData(sessions), [sessions]);
  const savings = useMemo(
    () =>
      computeEvVsPetrolSavings(
        stats.totalDistance,
        stats.totalExpenditure,
        petrolPrice,
        petrolMileage
      ),
    [stats.totalDistance, stats.totalExpenditure, petrolPrice, petrolMileage]
  );
  const battery = useMemo(() => computeBatteryHealth(sessions), [sessions]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header + Simple Timeframe Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <TrendingUp className="h-4 w-4" />
            <span>Insights</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            Spending &amp; Savings
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            {viewAllVehicles && scooters.length > 1
              ? `Combined stats for all ${scooters.length} scooters`
              : `${scooter?.name || "Your scooter"} • Easy summary of your charging costs`}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-card/70 p-1 w-fit">
          {SIMPLE_TIMEFRAMES.map((opt) => (
            <Button
              key={opt.value}
              size="sm"
              variant={dateFilter === opt.value ? "default" : "ghost"}
              onClick={() => setDateFilter(opt.value)}
              className="h-7 px-2.5 text-xs"
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {/* 3 Simple Key Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Card className="border-border/70 bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Spent
            </CardTitle>
            <Wallet className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl sm:text-2xl font-bold font-mono-num">
              {formatCurrency(stats.totalExpenditure, currency)}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Across {stats.totalSessions} {stats.totalSessions === 1 ? "charge" : "charges"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Electricity Used
            </CardTitle>
            <Zap className="h-4 w-4 text-chart-2" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl sm:text-2xl font-bold font-mono-num">
              {formatNumber(stats.totalElectricity, 1)}{" "}
              <span className="text-sm font-normal text-muted-foreground">kWh</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Avg {formatCurrency(stats.averageCost, currency)} per charge
            </p>
          </CardContent>
        </Card>

        <Card className="border-primary/25 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4">
            <CardTitle className="text-xs font-medium text-primary">
              Saved vs Petrol
            </CardTitle>
            <Flame className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl sm:text-2xl font-bold font-mono-num text-primary">
              {savings.hasDistance ? formatCurrency(savings.netSavings, currency) : "—"}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {savings.hasDistance
                ? `${formatNumber(stats.totalDistance, 0)} km ridden`
                : "Add odometer km to calculate"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Clean 3-Tab Layout */}
      <Tabs defaultValue="trends" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4 sm:inline-flex sm:w-auto">
          <TabsTrigger value="trends" className="text-xs gap-1.5">
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Monthly Trends</span>
            <span className="sm:hidden">Trends</span>
          </TabsTrigger>
          <TabsTrigger value="savings" className="text-xs gap-1.5">
            <Flame className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Petrol Savings</span>
            <span className="sm:hidden">Petrol</span>
          </TabsTrigger>
          <TabsTrigger value="locations" className="text-xs gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">By Location</span>
            <span className="sm:hidden">Places</span>
          </TabsTrigger>
          <TabsTrigger value="battery" className="text-xs gap-1.5">
            <BatteryCharging className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Battery Health</span>
            <span className="sm:hidden">Battery</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Monthly Trends */}
        <TabsContent value="trends" className="space-y-4">
          {!loading && monthlyData.length > 0 ? (
            <AnalyticsCharts monthlyData={monthlyData} currency={currency} />
          ) : (
            !loading && (
              <Card className="border-dashed text-center py-10 px-4">
                <CardContent className="space-y-3 pt-2">
                  <BarChart3 className="h-9 w-9 text-muted-foreground mx-auto opacity-50" />
                  <p className="font-semibold text-sm">No monthly charts yet</p>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                    Log a charging session to start seeing your monthly cost and electricity charts here.
                  </p>
                  <Link href="/calendar">
                    <Button size="sm" className="mt-1">
                      Open Charging Calendar
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )
          )}
        </TabsContent>

        {/* Tab 2: Petrol Savings */}
        <TabsContent value="savings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Flame className="h-4 w-4 text-primary" />
                Electric vs Petrol Comparison
              </CardTitle>
              <CardDescription className="text-xs">
                Compared against a petrol scooter at {currency}{petrolPrice}/L and {petrolMileage} km/L
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {savings.hasDistance ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5">
                      <div className="text-xs text-primary font-medium">You Saved</div>
                      <div className="text-xl font-bold font-mono-num text-primary mt-1">
                        {formatCurrency(savings.netSavings, currency)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-3.5">
                      <div className="text-xs text-muted-foreground">Your EV Cost</div>
                      <div className="text-xl font-bold font-mono-num mt-1">
                        {formatCurrency(stats.totalExpenditure, currency)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-3.5">
                      <div className="text-xs text-muted-foreground">Petrol Would Cost</div>
                      <div className="text-xl font-bold font-mono-num mt-1">
                        {formatCurrency(savings.petrolCost, currency)}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Based on {formatNumber(stats.totalDistance, 0)} km tracked
                    {stats.costPerKm !== null
                      ? ` (${formatCurrency(stats.costPerKm, currency)} per km)`
                      : ""}.
                  </p>
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-border p-5 text-center space-y-2">
                  <p className="text-sm font-medium text-foreground">
                    Odometer readings needed for petrol savings
                  </p>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    When logging a charge on the Calendar or Log Charge page, enter your Start km and End km to see exactly how much you save vs petrol.
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  Want to adjust petrol price or mileage?
                </span>
                <Link href="/settings">
                  <Button variant="ghost" size="sm" className="text-xs gap-1.5 text-primary">
                    <Settings className="h-3.5 w-3.5" />
                    <span>Edit in Settings</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: By Location */}
        <TabsContent value="locations" className="space-y-4">
          {!loading && locationData.length > 0 ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Spending by Location
                </CardTitle>
                <CardDescription className="text-xs">
                  Where you charge most often and how much each spot costs
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {locationData.map((loc) => {
                  const pct =
                    stats.totalExpenditure > 0
                      ? Math.round((loc.expenditure / stats.totalExpenditure) * 100)
                      : 0;
                  return (
                    <div key={loc.location} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{loc.location}</span>
                          <Badge variant="secondary" className="text-[10px] font-mono-num">
                            {loc.sessions} {loc.sessions === 1 ? "charge" : "charges"}
                          </Badge>
                        </div>
                        <div className="font-mono-num text-right">
                          <span className="font-bold text-foreground">
                            {formatCurrency(loc.expenditure, currency)}
                          </span>
                          <span className="text-muted-foreground ml-2">
                            ({formatNumber(loc.electricity, 1)} kWh • {pct}%)
                          </span>
                        </div>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : (
            !loading && (
              <Card className="border-dashed text-center py-10 px-4">
                <CardContent className="space-y-2 pt-2">
                  <MapPin className="h-8 w-8 text-muted-foreground mx-auto opacity-50" />
                  <p className="font-semibold text-sm">No location breakdown yet</p>
                  <p className="text-xs text-muted-foreground">
                    Log charges with Home, Office, or Hypercharger to compare costs by location.
                  </p>
                </CardContent>
              </Card>
            )
          )}
        </TabsContent>

        {/* Tab 4: Battery Health */}
        <TabsContent value="battery" className="space-y-4">
          {!loading && battery.totalSessions > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <Card className="border-border/70 bg-card/80">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Charge Cycles
                    </CardTitle>
                    <RefreshCw className="h-4 w-4 text-primary" />
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <div className="text-xl sm:text-2xl font-bold font-mono-num">
                      {formatNumber(battery.equivalentCycles, 1)}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Full-pack equivalents across {battery.totalSessions}{" "}
                      {battery.totalSessions === 1 ? "charge" : "charges"}
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-border/70 bg-card/80">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Charged to 100%
                    </CardTitle>
                    <BatteryCharging className="h-4 w-4 text-primary" />
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <div className="text-xl sm:text-2xl font-bold font-mono-num">
                      {battery.fullCharges}
                      <span className="text-sm font-normal text-muted-foreground">
                        {" "}
                        ({formatNumber(battery.fullChargePct, 0)}%)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Occasional full charges are fine; daily 100% top-ups work the pack harder
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-border/70 bg-card/80">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Fast / Public Charges
                    </CardTitle>
                    <Zap className="h-4 w-4 text-chart-2" />
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <div className="text-xl sm:text-2xl font-bold font-mono-num">
                      {battery.fastCharges}
                      <span className="text-sm font-normal text-muted-foreground">
                        {" "}
                        ({formatNumber(battery.fastChargePct, 0)}%)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Based on charges logged at a public or fast charger
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-border/70 bg-card/80">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4">
                    <CardTitle className="text-xs font-medium text-muted-foreground">
                      Run Down to ≤15%
                    </CardTitle>
                    <Gauge className="h-4 w-4 text-primary" />
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <div className="text-xl sm:text-2xl font-bold font-mono-num">
                      {battery.deepDischarges}
                      <span className="text-sm font-normal text-muted-foreground">
                        {" "}
                        ({formatNumber(battery.deepDischargePct, 0)}%)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Deep discharges are the hardest on a battery — plug in earlier when you can
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <BatteryCharging className="h-4 w-4 text-primary" />
                    Your Charging Habits
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Averages from your {battery.totalSessions} logged{" "}
                    {battery.totalSessions === 1 ? "charge" : "charges"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <div className="text-[11px] text-muted-foreground">Usually start at</div>
                      <div className="text-lg font-bold font-mono-num mt-0.5">
                        {formatNumber(battery.averageStartPct, 0)}%
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <div className="text-[11px] text-muted-foreground">Average top-up</div>
                      <div className="text-lg font-bold font-mono-num mt-0.5">
                        +{formatNumber(battery.averageDepthPct, 0)}%
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-3">
                      <div className="text-[11px] text-muted-foreground">Usually end at</div>
                      <div className="text-lg font-bold font-mono-num mt-0.5">
                        {formatNumber(battery.averageEndPct, 0)}%
                      </div>
                    </div>
                  </div>

                  {battery.byLocation.length > 0 && (
                    <div className="space-y-2.5">
                      {battery.byLocation.map((row) => (
                        <div key={row.type} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground">{row.type}</span>
                            <span className="text-muted-foreground font-mono-num">
                              {row.sessions} {row.sessions === 1 ? "charge" : "charges"} •{" "}
                              {formatNumber(row.pct, 0)}%
                            </span>
                          </div>
                          <Progress value={row.pct} className="h-1.5" />
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] text-muted-foreground">
                    Detail for the curious: {formatNumber(battery.equivalentCycles, 2)} equivalent
                    full cycles is total charge added ÷ 100. “Fast charges” here means charges you
                    logged at a public/fast location — the logbook doesn’t measure charger power
                    directly.
                  </p>
                </CardContent>
              </Card>
            </>
          ) : (
            !loading && (
              <Card className="border-dashed text-center py-10 px-4">
                <CardContent className="space-y-2 pt-2">
                  <BatteryCharging className="h-8 w-8 text-muted-foreground mx-auto opacity-50" />
                  <p className="font-semibold text-sm">No battery habits yet</p>
                  <p className="text-xs text-muted-foreground">
                    Log a few charges and this page will show your charge cycles, how often you hit
                    100%, fast-charging count, and deep discharges.
                  </p>
                </CardContent>
              </Card>
            )
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
