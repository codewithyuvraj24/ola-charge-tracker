"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { useScooter } from "@/providers/scooter-provider";
import {
  addChargingSession,
  deleteChargingSession,
  restoreChargingSession,
} from "@/lib/firebase/firestore";
import { computeDashboardStats, calculateSession, effectiveHomeRate } from "@/lib/ev/calculations";
import { validateSessionInput, firstValidationError, type SessionFieldErrors } from "@/lib/ev/validation";
import { formatCurrency, formatNumber, formatDate, sanitizePctInput } from "@/lib/utils";
import type { ChargingSession, TariffPreset } from "@/lib/ev/types";
import { DEFAULT_TARIFF_PRESETS } from "@/lib/ev/types";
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
  Repeat,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";

export default function DashboardPage() {
  const { user, userProfile } = useAuth();
  const {
    scooter,
    scooters,
    viewAllVehicles,
    setSelectedScooterId,
    sessions,
    loadingSessions: loading,
    refreshSessions,
    removeSessionsLocally,
  } = useScooter();
  const currency = userProfile?.currency || "₹";
  const monthlyBudget = userProfile?.monthlyBudget;
  const presets: TariffPreset[] =
    userProfile?.tariffPresets && userProfile.tariffPresets.length > 0
      ? userProfile.tariffPresets
      : DEFAULT_TARIFF_PRESETS;

  // Simple Quick Log State (empty percentage fields so user can type directly without clearing 0)
  const [gaugeStart, setGaugeStart] = useState<string>("");
  const [gaugeEnd, setGaugeEnd] = useState<string>("");
  const [quickLocation, setQuickLocation] = useState<string>("Home");
  const [quickRate, setQuickRate] = useState<number | null>(null);
  const [loggingQuick, setLoggingQuick] = useState(false);
  const [deletingSession, setDeletingSession] = useState<ChargingSession | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [quickErrors, setQuickErrors] = useState<SessionFieldErrors>({});

  // Default home rate: real-bill effective rate if entered, else scooter rate
  const homeRate = effectiveHomeRate(userProfile, scooter?.electricityRate ?? 12);
  const activeQuickRate = quickRate ?? homeRate;

  const { monthSpend, thisMonthCount } = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    let spend = 0;
    let count = 0;
    for (const s of sessions) {
      const d = s.date.toDate();
      if (d.getMonth() === curMonth && d.getFullYear() === curYear) {
        spend += s.totalCost;
        count += 1;
      }
    }
    return { monthSpend: spend, thisMonthCount: count };
  }, [sessions]);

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

  // Most recent session (list is date-desc) powers one-tap "Repeat last charge"
  const lastSession = sessions.length > 0 ? sessions[0] : null;

  const handleRepeatLast = () => {
    if (!lastSession) return;
    setGaugeStart(String(lastSession.startPercentage));
    setGaugeEnd(String(lastSession.endPercentage));
    setQuickLocation(lastSession.location || "Home");
    setQuickRate(lastSession.electricityRate);
    setQuickErrors({});
    toast.success("Filled from your last charge — adjust the % if today differs, then Save.");
  };

  const handleQuickLog = async () => {
    if (!user || !scooter) return;
    const validation = validateSessionInput({
      startPercentage: gaugeStartNum,
      endPercentage: gaugeEndNum,
      electricityRate: activeQuickRate,
    });
    setQuickErrors(validation.errors);
    if (!validation.valid || !quickCalc || gaugeStartNum === null || gaugeEndNum === null) {
      const msg = firstValidationError(validation);
      if (msg) toast.error(msg);
      return;
    }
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
      await refreshSessions();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to record session";
      toast.error(msg);
    } finally {
      setLoggingQuick(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || !deletingSession) return;
    const removed = deletingSession;
    setIsDeleting(true);
    try {
      await deleteChargingSession(user.uid, removed.id);
      removeSessionsLocally([removed.id]);
      setDeletingSession(null);
      toast.success("Charging log deleted", {
        duration: 8000,
        action: {
          label: "Undo",
          onClick: async () => {
            try {
              await restoreChargingSession(user.uid, removed);
              await refreshSessions();
              toast.success("Charge restored");
            } catch {
              toast.error("Couldn't restore that log — please re-add it manually.");
            }
          },
        },
      });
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
      <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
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
            <div className="text-lg sm:text-2xl font-bold font-mono-num text-foreground">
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
            <div className="text-lg sm:text-2xl font-bold font-mono-num text-foreground">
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

        {/* Total Electricity Used */}
        <Card className="border-border/70 bg-card/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5 p-4 sm:p-5 sm:pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Electricity Used
            </CardTitle>
            <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center text-chart-2">
              <Zap className="h-4 w-4 fill-current" />
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0 space-y-1">
            <div className="text-lg sm:text-2xl font-bold font-mono-num text-foreground">
              {formatNumber(stats.totalElectricity, 1)}{" "}
              <span className="text-sm font-normal text-muted-foreground">kWh</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Across {stats.totalSessions} total {stats.totalSessions === 1 ? "charge" : "charges"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3. Simple & Intuitive Quick Charge Card */}
      <Card className="border-primary/30 bg-primary/5 shadow-sm overflow-hidden">
        <CardHeader className="p-4 sm:p-5 pb-3 border-b border-primary/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                <Zap className="h-4 w-4 fill-current" />
              </div>
              <div>
                <CardTitle className="text-base font-bold text-foreground">Quick Log Today</CardTitle>
                <p className="text-xs text-muted-foreground">Log today&apos;s charge in 2 taps</p>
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
                  <span>Full Form</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 space-y-4">
          {/* Quick Tap Presets */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">1. Common charging ranges:</span>
              {lastSession && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRepeatLast}
                  className="h-9 sm:h-7 text-xs gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                  title={`Prefill from ${formatDate(lastSession.date.toDate())}: ${lastSession.startPercentage}% → ${lastSession.endPercentage}%`}
                >
                  <Repeat className="h-3.5 w-3.5" />
                  <span>
                    Repeat last charge ({lastSession.startPercentage}% → {lastSession.endPercentage}%)
                  </span>
                </Button>
              )}
            </div>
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
                    className={`p-3 sm:p-2.5 min-h-[52px] sm:min-h-0 rounded-lg border text-left transition-all ${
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
                onChange={(e) => {
                  setGaugeStart(sanitizePctInput(e.target.value, 99));
                  setQuickErrors((p) => ({ ...p, startPercentage: undefined }));
                }}
                aria-invalid={!!quickErrors.startPercentage}
                className="font-mono-num font-semibold text-base sm:text-sm h-12 sm:h-9 bg-background"
              />
              {quickErrors.startPercentage && (
                <p className="text-[11px] text-destructive">{quickErrors.startPercentage}</p>
              )}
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
                onChange={(e) => {
                  setGaugeEnd(sanitizePctInput(e.target.value, 100));
                  setQuickErrors((p) => ({ ...p, endPercentage: undefined }));
                }}
                aria-invalid={!!quickErrors.endPercentage}
                className="font-mono-num font-semibold text-base sm:text-sm h-12 sm:h-9 bg-background text-primary"
              />
              {quickErrors.endPercentage && (
                <p className="text-[11px] text-destructive">{quickErrors.endPercentage}</p>
              )}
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
                className="h-10 sm:h-7 text-xs font-mono-num px-3.5"
              >
                Home ({currency}{homeRate}/u{homeRate !== (scooter?.electricityRate ?? 12) ? " · bill rate" : ""})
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
                    className="h-10 sm:h-7 text-xs font-mono-num px-3.5"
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
              className="gap-2 font-semibold h-12 sm:h-10 w-full sm:w-auto"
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
            <div className="p-8 text-center space-y-2.5">
              <BatteryCharging className="h-10 w-10 text-primary/70 mx-auto" />
              <p className="font-semibold text-sm">Welcome! No charges logged yet</p>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Tap a preset like <strong className="text-foreground">20% → 80%</strong> above and hit{" "}
                <strong className="text-foreground">Save Charge</strong>, or open{" "}
                <Link href="/calendar" className="text-primary underline underline-offset-2">
                  Calendar Log
                </Link>{" "}
                to add past dates.
              </p>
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
