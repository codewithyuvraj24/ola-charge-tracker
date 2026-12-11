"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { useScooter } from "@/providers/scooter-provider";
import { getChargingSessions, addChargingSession, deleteChargingSession } from "@/lib/firestore";
import { computeDashboardStats, calculateSession } from "@/lib/calculations";
import { formatCurrency, formatNumber, formatDate, sanitizePctInput } from "@/lib/utils";
import type { ChargingSession, TariffPreset } from "@/lib/types";
import { DEFAULT_TARIFF_PRESETS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CalendarDays,
  ArrowRight,
  Zap,
  Gauge,
  BatteryCharging,
  Trash2,
  Wallet,
  MapPin,
  Bike,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

export default function DashboardPage() {
  const { user, userProfile } = useAuth();
  const { scooter, scooters, activeFilterScooterId, viewAllVehicles, setSelectedScooterId } = useScooter();
  const currency = userProfile?.currency || "₹";
  const monthlyBudget = userProfile?.monthlyBudget;
  const presets: TariffPreset[] =
    userProfile?.tariffPresets && userProfile.tariffPresets.length > 0
      ? userProfile.tariffPresets
      : DEFAULT_TARIFF_PRESETS;

  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [monthSpend, setMonthSpend] = useState<number>(0);
  const [thisMonthCount, setThisMonthCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Simple Quick Log State (empty percentage fields so user can type directly without clearing 0)
  const [gaugeStart, setGaugeStart] = useState<string>("");
  const [gaugeEnd, setGaugeEnd] = useState<string>("");
  const [quickLocation, setQuickLocation] = useState<string>("Home");
  const [quickRate, setQuickRate] = useState<number | null>(null);
  const [loggingQuick, setLoggingQuick] = useState(false);
  const [deletingSession, setDeletingSession] = useState<ChargingSession | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeQuickRate = quickRate ?? scooter?.electricityRate ?? 12;

  const fetchSessions = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const list = await getChargingSessions(user.uid, undefined, undefined, activeFilterScooterId);
      setSessions(list);

      // Compute current calendar month metrics
      const now = new Date();
      const thisMonthList = list.filter((s) => {
        const d = s.date.toDate();
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
      setMonthSpend(thisMonthList.reduce((acc, s) => acc + s.totalCost, 0));
      setThisMonthCount(thisMonthList.length);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [user, activeFilterScooterId]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const stats = useMemo(() => computeDashboardStats(sessions), [sessions]);

  const gaugeStartNum = gaugeStart === "" ? null : Number(gaugeStart);
  const gaugeEndNum = gaugeEnd === "" ? null : Number(gaugeEnd);

  const quickCalc = useMemo(() => {
    if (
      !scooter ||
      gaugeStartNum === null ||
      gaugeEndNum === null ||
      gaugeEndNum <= gaugeStartNum
    ) {
      return null;
    }
    return calculateSession(
      gaugeStartNum,
      gaugeEndNum,
      scooter.batteryCapacity,
      activeQuickRate,
      scooter.chargingLoss
    );
  }, [gaugeStartNum, gaugeEndNum, scooter, activeQuickRate]);

  const handleQuickLog = async () => {
    if (!user || !scooter || !quickCalc || gaugeStartNum === null || gaugeEndNum === null) return;
    setLoggingQuick(true);
    try {
      await addChargingSession(
        user.uid,
        {
          date: new Date(),
          startPercentage: gaugeStartNum,
          endPercentage: gaugeEndNum,
          electricityRate: activeQuickRate,
          location: quickLocation,
          notes: "Quick log",
        },
        scooter
      );
      toast.success(`Logged ${gaugeStartNum}% → ${gaugeEndNum}% (${formatCurrency(quickCalc.totalCost, currency)})`);
      setGaugeStart("");
      setGaugeEnd("");
      await fetchSessions();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to record session";
      toast.error(msg);
    } finally {
      setLoggingQuick(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || !deletingSession) return;
    setIsDeleting(true);
    try {
      await deleteChargingSession(user.uid, deletingSession.id);
      setSessions((prev) => prev.filter((item) => item.id !== deletingSession.id));
      toast.success("Charging log deleted");
      setDeletingSession(null);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to delete log";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const QUICK_PRESETS = [
    { label: "20% → 80%", desc: "Daily commute", s: 20, e: 80 },
    { label: "20% → 100%", desc: "Full charge", s: 20, e: 100 },
    { label: "10% → 100%", desc: "Deep charge", s: 10, e: 100 },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* 1. Header with Vehicle Context & Easy Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Bike className="h-4 w-4" />
            <span>{viewAllVehicles && scooters.length > 1 ? "Garage Overview" : scooter?.name || "Your Scooter"}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-0.5">
            Charging Overview
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            {scooter?.model} • {scooter?.batteryCapacity} kWh battery • {currency}{scooter?.electricityRate}/kWh
          </p>
        </div>

        {scooters.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg border border-border bg-card/60">
            {scooters.map((s) => (
              <Button
                key={s.id}
                size="sm"
                variant={!viewAllVehicles && scooter?.id === s.id ? "default" : "ghost"}
                onClick={() => setSelectedScooterId(s.id)}
                className="h-7 px-2.5 text-xs"
              >
                {s.name}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Key Summary Cards (Clean 3-metric layout) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Month Spend & Budget */}
        <Card className="border-border/70 bg-card/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4 sm:p-5 sm:pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              This Month ({new Date().toLocaleString("en-IN", { month: "short" })})
            </CardTitle>
            <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Wallet className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 space-y-2">
            <div className="text-2xl font-bold font-mono-num text-foreground">
              {formatCurrency(monthSpend, currency)}
            </div>
            {monthlyBudget && monthlyBudget > 0 ? (
              <div className="space-y-1">
                <Progress value={Math.min(100, (monthSpend / monthlyBudget) * 100)} className="h-1.5" />
                <div className="flex justify-between text-[11px] text-muted-foreground font-mono-num">
                  <span>{Math.round((monthSpend / monthlyBudget) * 100)}% of limit</span>
                  <span>{formatCurrency(monthlyBudget, currency)} budget</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Across {thisMonthCount} charge{thisMonthCount === 1 ? "" : "s"} this month
              </p>
            )}
          </CardContent>
        </Card>

        {/* Real Cost Per KM */}
        <Card className="border-border/70 bg-card/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4 sm:p-5 sm:pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Cost Per Kilometre
            </CardTitle>
            <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <Gauge className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 space-y-1">
            <div className="text-2xl font-bold font-mono-num text-foreground">
              {stats.costPerKm !== null ? `${formatCurrency(stats.costPerKm, currency)}/km` : "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.totalDistance > 0 ? (
                <span>{formatNumber(stats.totalDistance, 0)} km tracked</span>
              ) : (
                <span>Add odometer reading to calculate</span>
              )}
            </p>
          </CardContent>
        </Card>

        {/* Total Electricity & Full Cycles */}
        <Card className="border-border/70 bg-card/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4 sm:p-5 sm:pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Power Drawn
            </CardTitle>
            <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center text-chart-2">
              <Zap className="h-4 w-4 fill-current" />
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 space-y-1">
            <div className="text-2xl font-bold font-mono-num text-foreground">
              {formatNumber(stats.totalElectricity, 1)}{" "}
              <span className="text-sm font-normal text-muted-foreground">kWh</span>
            </div>
            <p className="text-xs text-muted-foreground font-mono-num">
              ~{formatNumber(stats.equivalentCycles, 1)} full cycles • {stats.totalSessions} charges
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3. Simple & Intuitive Quick Charge Card */}
      <Card className="border-primary/30 bg-primary/5 shadow-sm overflow-hidden">
        <CardHeader className="p-4 sm:p-5 pb-3 border-b border-primary/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                <Zap className="h-4 w-4 fill-current" />
              </div>
              <div>
                <CardTitle className="text-base font-bold text-foreground">Quick Log a Charge</CardTitle>
                <p className="text-xs text-muted-foreground">Record today&apos;s charging session in seconds</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Link href="/calendar">
                <Button variant="outline" size="sm" className="text-xs gap-1.5 h-8 bg-background/70">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" />
                  <span>Calendar Log</span>
                </Button>
              </Link>
              <Link href="/add-session">
                <Button variant="ghost" size="sm" className="text-xs text-primary gap-1 h-8">
                  <span>Detailed Form</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 space-y-4">
          {/* Quick Tap Presets */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">1. Common charging ranges:</span>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_PRESETS.map((p) => {
                const active = gaugeStart === String(p.s) && gaugeEnd === String(p.e);
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setGaugeStart(String(p.s));
                      setGaugeEnd(String(p.e));
                    }}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      active
                        ? "border-primary bg-primary/15 text-primary font-semibold shadow-sm"
                        : "border-border bg-card/60 hover:bg-card text-foreground"
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-mono-num font-bold">{p.label}</div>
                    <div className="text-[11px] text-muted-foreground hidden sm:block">{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start & End Battery Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">Start Battery %</label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                max="99"
                placeholder="e.g. 20"
                value={gaugeStart}
                onChange={(e) => setGaugeStart(sanitizePctInput(e.target.value, 99))}
                className="font-mono-num font-semibold text-sm h-9 bg-background"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">End Battery %</label>
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                max="100"
                placeholder="e.g. 80"
                value={gaugeEnd}
                onChange={(e) => setGaugeEnd(sanitizePctInput(e.target.value, 100))}
                className="font-mono-num font-semibold text-sm h-9 bg-background text-primary"
              />
            </div>
          </div>

          {/* Location Chips */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span>2. Charging location:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={quickLocation === "Home" && quickRate === null ? "default" : "outline"}
                onClick={() => {
                  setQuickLocation("Home");
                  setQuickRate(null);
                }}
                className="h-7 text-xs font-mono-num"
              >
                Home ({currency}{scooter?.electricityRate ?? 12}/u)
              </Button>
              {presets.map((p) => {
                const active = quickLocation === p.location && quickRate === p.rate;
                return (
                  <Button
                    key={p.id}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() => {
                      setQuickLocation(p.location);
                      setQuickRate(p.rate);
                    }}
                    className="h-7 text-xs font-mono-num"
                  >
                    {p.label} ({p.rate === 0 ? "Free" : `${currency}${p.rate}/u`})
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Live Result & Save Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-primary/15">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
              <div className="text-xs sm:text-sm font-mono-num text-foreground">
                {quickCalc ? (
                  <span>
                    +{quickCalc.addedPercentage}% • {formatNumber(quickCalc.gridUnits, 2)} units •{" "}
                    <strong className="text-primary font-bold">{formatCurrency(quickCalc.totalCost, currency)}</strong>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Select battery range to see cost</span>
                )}
              </div>
            </div>

            <Button
              type="button"
              disabled={!quickCalc || loggingQuick}
              onClick={handleQuickLog}
              className="gap-2 font-semibold shadow-sm w-full sm:w-auto"
            >
              <Zap className="h-4 w-4 fill-current" />
              <span>{loggingQuick ? "Saving..." : "Save Charge"}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 4. Recent Activity (Clean, readable feed) */}
      <Card className="border-border/70 shadow-sm bg-card/80">
        <CardHeader className="flex flex-row items-center justify-between pb-3 p-4 sm:p-5 sm:pb-3 border-b border-border/50">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">Recent Charges</CardTitle>
            <p className="text-xs text-muted-foreground">Your latest recorded sessions</p>
          </div>
          <Link href="/history">
            <Button variant="ghost" size="sm" className="text-xs text-primary gap-1">
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-xs text-muted-foreground">Loading recent charges...</div>
          ) : sessions.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <BatteryCharging className="h-10 w-10 text-muted-foreground mx-auto opacity-50" />
              <p className="font-semibold text-sm">No charging sessions yet</p>
              <p className="text-xs text-muted-foreground">Use the Quick Log card above to record your first charge!</p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {sessions.slice(0, 5).map((s) => (
                <div key={s.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Zap className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs sm:text-sm text-foreground">
                          {s.startPercentage}% → {s.endPercentage}%
                        </span>
                        <Badge variant="secondary" className="text-[10px] font-mono-num px-1.5 py-0">
                          +{s.addedPercentage}%
                        </Badge>
                      </div>
                      <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5">
                        <span>{formatDate(s.date.toDate())}</span>
                        <span>•</span>
                        <span>{s.location || "Home"}</span>
                        <span>•</span>
                        <span className="font-mono-num">{formatNumber(s.gridUnits, 2)} kWh</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold font-mono-num text-foreground">
                      {formatCurrency(s.totalCost, currency)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={() => setDeletingSession(s)}
                      title="Delete log"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5. Helpful Links Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link href="/analytics" className="group">
          <Card className="p-4 border-border/70 hover:border-primary/40 bg-card/60 transition-all flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                View Detailed Insights
              </span>
              <p className="text-[11px] text-muted-foreground">Monthly trends, EV vs petrol savings, and locations</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
          </Card>
        </Link>

        <Link href="/settings" className="group">
          <Card className="p-4 border-border/70 hover:border-primary/40 bg-card/60 transition-all flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                <Bike className="h-3.5 w-3.5 text-primary" />
                Garage &amp; Tariff Settings
              </span>
              <p className="text-[11px] text-muted-foreground">Manage vehicles, electricity rates, and monthly budget</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
          </Card>
        </Link>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingSession} onOpenChange={(open) => !open && !isDeleting && setDeletingSession(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Charging Log?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingSession
                ? `Delete the ${formatDate(deletingSession.date.toDate())} session (+${deletingSession.addedPercentage}%, ${formatCurrency(deletingSession.totalCost, currency)})? Your stats will recalculate automatically.`
                : "This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete Log"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
