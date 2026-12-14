"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useScooter } from "@/providers/scooter-provider";
import {
  addChargingSession,
  deleteChargingSession,
  restoreChargingSession,
} from "@/lib/firebase/firestore";
import { validateSessionInput, firstValidationError, type SessionFieldErrors } from "@/lib/ev/validation";
import { calculateSession } from "@/lib/ev/calculations";
import { groupSessionsByDate, toDateKey } from "@/lib/ev/calendar";
import {
  formatCurrency,
  formatDateShort,
  formatNumber,
  parseLocalDateInput,
  sanitizeDecimalInput,
  sanitizePctInput,
} from "@/lib/utils";
import { DEFAULT_TARIFF_PRESETS, LOCATION_TYPES, type ChargingSession, type TariffPreset } from "@/lib/ev/types";
import { ChargingCalendar } from "@/components/ev/charging-calendar";
import { ChargePulseButton } from "@/components/shared/uiverse";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  ChevronDown,
  ChevronUp,
  MapPin,
  Plus,
  Trash2,
  Zap,
  Bike,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

const QUICK_RANGES = [
  { label: "20% → 80%", s: 20, e: 80 },
  { label: "20% → 100%", s: 20, e: 100 },
  { label: "10% → 100%", s: 10, e: 100 },
];

function createNoonDate(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
}

export default function CalendarLogPage() {
  const { user, userProfile } = useAuth();
  const {
    scooter,
    scooters,
    viewAllVehicles,
    setSelectedScooterId,
    refreshScooter,
    sessions,
    loadingSessions: loading,
    refreshSessions,
    removeSessionsLocally,
  } = useScooter();

  const currency = userProfile?.currency || "₹";
  const presets: TariffPreset[] =
    userProfile?.tariffPresets && userProfile.tariffPresets.length > 0
      ? userProfile.tariffPresets
      : DEFAULT_TARIFF_PRESETS;

  const [selectedDate, setSelectedDate] = useState<Date>(() => createNoonDate());

  // Target scooter for manual log creation
  const [targetScooterId, setTargetScooterId] = useState<string>(scooter?.id || "");
  const targetScooter = useMemo(
    () => scooters.find((s) => s.id === targetScooterId) || scooter || scooters[0] || null,
    [scooters, targetScooterId, scooter]
  );

  // Manual form state (empty percentage fields so user can type directly without clearing 0)
  const [startPct, setStartPct] = useState<string>("");
  const [endPct, setEndPct] = useState<string>("");
  const [location, setLocation] = useState<string>("Home");
  const [rate, setRate] = useState<string>(
    scooter?.electricityRate !== undefined ? String(scooter.electricityRate) : "12"
  );
  const [showExtras, setShowExtras] = useState(false);
  const [startOdo, setStartOdo] = useState<string>("");
  const [endOdo, setEndOdo] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation state
  const [deletingSession, setDeletingSession] = useState<ChargingSession | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<SessionFieldErrors>({});

  // Honor optional ?date=YYYY-MM-DD query param on initial load
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const dateParam = params.get("date");
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      setSelectedDate(parseLocalDateInput(dateParam));
    }
  }, []);

  useEffect(() => {
    if (scooter?.id) {
      setTargetScooterId((prev) => prev || scooter.id);
    }
  }, [scooter?.id]);

  useEffect(() => {
    if (targetScooter) {
      setRate(String(targetScooter.electricityRate));
    }
  }, [targetScooter]);

  const groupedByDate = useMemo(() => groupSessionsByDate(sessions), [sessions]);
  const selectedKey = toDateKey(selectedDate);
  const daySummary = groupedByDate[selectedKey];
  const daySessions = daySummary?.sessions || [];

  const todayKey = toDateKey(new Date());
  const yesterdayDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d;
  }, []);
  const yesterdayKey = toDateKey(yesterdayDate);

  const selectedDateLabel = useMemo(() => {
    return selectedDate.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }, [selectedDate]);

  const startPctNum = startPct === "" ? null : Number(startPct);
  const endPctNum = endPct === "" ? null : Number(endPct);
  const rateNum = rate === "" ? null : Number(rate);

  const calc = useMemo(() => {
    if (
      !targetScooter ||
      startPctNum === null ||
      endPctNum === null ||
      rateNum === null ||
      endPctNum <= startPctNum
    ) {
      return null;
    }
    const sOdo = startOdo ? parseFloat(startOdo) : undefined;
    const eOdo = endOdo ? parseFloat(endOdo) : undefined;
    return calculateSession(
      startPctNum,
      endPctNum,
      targetScooter.batteryCapacity,
      rateNum,
      targetScooter.chargingLoss,
      sOdo,
      eOdo
    );
  }, [targetScooter, startPctNum, endPctNum, rateNum, startOdo, endOdo]);

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !targetScooter) return;

    const sOdoNum = startOdo ? parseFloat(startOdo) : undefined;
    const eOdoNum = endOdo ? parseFloat(endOdo) : undefined;

    const validation = validateSessionInput({
      startPercentage: startPctNum,
      endPercentage: endPctNum,
      electricityRate: rateNum,
      startOdometer: sOdoNum ?? null,
      endOdometer: eOdoNum ?? null,
    });
    setFieldErrors(validation.errors);
    if (!validation.valid) {
      const msg = firstValidationError(validation);
      if (msg) toast.error(msg);
      return;
    }
    if (startPctNum === null || endPctNum === null || rateNum === null) return;

    setSubmitting(true);
    try {
      await addChargingSession(
        user.uid,
        {
          date: selectedDate,
          startPercentage: startPctNum,
          endPercentage: endPctNum,
          electricityRate: rateNum,
          startOdometer: sOdoNum,
          endOdometer: eOdoNum,
          location: location.trim() || undefined,
          notes: notes.trim() || undefined,
        },
        targetScooter
      );

      toast.success(
        `Logged +${endPctNum - startPctNum}% (${formatCurrency(calc?.totalCost || 0, currency)}) for ${formatDateShort(selectedDate)}`
      );
      setStartPct("");
      setEndPct("");
      setStartOdo("");
      setEndOdo("");
      setNotes("");
      await Promise.all([refreshSessions(), refreshScooter()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save charging log";
      toast.error(msg);
    } finally {
      setSubmitting(false);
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
      toast.success("Charging log removed", {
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete log";
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <CalendarDays className="h-4 w-4" />
            <span>Charging Calendar</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            Log by Calendar
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Tap any date to review charges or manually add a charging log for that day
          </p>
        </div>

        {scooters.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg border border-border bg-card/60">
            {scooters.map((s) => (
              <Button
                key={s.id}
                size="sm"
                variant={!viewAllVehicles && scooter?.id === s.id ? "default" : "ghost"}
                onClick={() => {
                  setSelectedScooterId(s.id);
                  setTargetScooterId(s.id);
                }}
                className="h-7 px-2.5 text-xs"
              >
                {s.name}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Main Split: Calendar (7 cols) + Selected Day Logs & Manual Add (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-7 border-border/70 bg-card/80 shadow-sm">
          <CardContent className="p-3.5 sm:p-5">
            {loading ? (
              <div className="py-20 text-center text-xs text-muted-foreground">
                Loading calendar sessions...
              </div>
            ) : (
              <ChargingCalendar
                sessions={sessions}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                currency={currency}
              />
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-4">
          {/* Selected Date Existing Logs */}
          <Card className="border-border/70 bg-card/80 shadow-sm">
            <CardHeader className="p-4 pb-3 border-b border-border/50">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold">{selectedDateLabel}</CardTitle>
                  <CardDescription className="text-xs">
                    {daySessions.length === 0
                      ? "No logs recorded on this day"
                      : `${daySessions.length} log${daySessions.length > 1 ? "s" : ""} • ${formatNumber(
                          daySummary.totalUnits,
                          2
                        )} kWh • ${formatCurrency(daySummary.totalCost, currency)}`}
                  </CardDescription>
                </div>
                {selectedKey === todayKey && (
                  <Badge className="text-[10px]">Today</Badge>
                )}
                {selectedKey === yesterdayKey && (
                  <Badge variant="secondary" className="text-[10px]">Yesterday</Badge>
                )}
              </div>
            </CardHeader>

            {daySessions.length > 0 && (
              <CardContent className="p-0 divide-y divide-border/60">
                {daySessions.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Zap className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <span>
                            {item.startPercentage}% → {item.endPercentage}%
                          </span>
                          <Badge variant="secondary" className="text-[10px] font-mono-num px-1.5 py-0">
                            +{item.addedPercentage}%
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.location || "Home"} • {formatNumber(item.gridUnits, 2)} kWh
                          {item.notes ? ` • ${item.notes}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono-num font-bold">
                        {formatCurrency(item.totalCost, currency)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setDeletingSession(item)}
                        aria-label="Delete charging log"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>

          {/* Manual Add Form for Selected Calendar Date */}
          <Card className="border-primary/30 bg-primary/5 shadow-sm">
            <CardHeader className="p-4 pb-3 border-b border-primary/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                    <Plus className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm sm:text-base font-bold">
                      Add Log for {formatDateShort(selectedDate)}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {targetScooter?.name} ({targetScooter?.batteryCapacity} kWh)
                    </CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4">
              <form onSubmit={handleManualAdd} className="space-y-3.5">
                {/* Vehicle selector when user has multiple scooters */}
                {scooters.length > 1 && (
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Bike className="h-3.5 w-3.5 text-primary" />
                      Scooter
                    </Label>
                    <Select
                      value={targetScooter?.id || ""}
                      onValueChange={(val) => setTargetScooterId(val)}
                    >
                      <SelectTrigger className="h-9 bg-background text-xs">
                        <SelectValue placeholder="Choose scooter" />
                      </SelectTrigger>
                      <SelectContent>
                        {scooters.map((s) => (
                          <SelectItem key={s.id} value={s.id} className="text-xs">
                            {s.name} ({s.batteryCapacity} kWh)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Quick Battery Presets */}
                <div className="grid grid-cols-3 gap-1.5">
                  {QUICK_RANGES.map((p) => {
                    const active = startPct === String(p.s) && endPct === String(p.e);
                    return (
                      <Button
                        key={p.label}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => {
                          setStartPct(String(p.s));
                          setEndPct(String(p.e));
                        }}
                        className="h-10 sm:h-8 text-xs font-mono-num px-3"
                      >
                        {p.label}
                      </Button>
                    );
                  })}
                </div>

                {/* Start & End % */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="cal-start-pct" className="text-xs">
                      Start Battery %
                    </Label>
                    <Input
                      id="cal-start-pct"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="99"
                      placeholder="e.g. 20"
                      value={startPct}
                      onChange={(e) => {
                        setStartPct(sanitizePctInput(e.target.value, 99));
                        setFieldErrors((p) => ({ ...p, startPercentage: undefined }));
                      }}
                      aria-invalid={!!fieldErrors.startPercentage}
                      className="h-9 bg-background font-mono-num font-semibold"
                      required
                    />
                    {fieldErrors.startPercentage && (
                      <p className="text-[11px] text-destructive">{fieldErrors.startPercentage}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cal-end-pct" className="text-xs">
                      End Battery %
                    </Label>
                    <Input
                      id="cal-end-pct"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="100"
                      placeholder="e.g. 80"
                      value={endPct}
                      onChange={(e) => {
                        setEndPct(sanitizePctInput(e.target.value, 100));
                        setFieldErrors((p) => ({ ...p, endPercentage: undefined }));
                      }}
                      aria-invalid={!!fieldErrors.endPercentage}
                      className="h-9 bg-background font-mono-num font-semibold text-primary"
                      required
                    />
                    {fieldErrors.endPercentage && (
                      <p className="text-[11px] text-destructive">{fieldErrors.endPercentage}</p>
                    )}
                  </div>
                </div>

                {/* Location Presets */}
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    Location &amp; Tariff
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {LOCATION_TYPES.map((t) => (
                      <Button
                        key={t}
                        type="button"
                        size="sm"
                        variant={location.toLowerCase() === t.toLowerCase() ? "default" : "outline"}
                        onClick={() => setLocation(t)}
                        className="h-10 sm:h-7 px-3 text-xs ios-touch"
                      >
                        {t}
                      </Button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((p) => {
                      const active =
                        location.toLowerCase() === p.location.toLowerCase() &&
                        rate !== "" &&
                        Number(rate) === Number(p.rate);
                      return (
                        <Button
                          key={p.id}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          onClick={() => {
                            setLocation(p.location);
                            setRate(String(p.rate));
                          }}
                          className="h-7 px-2.5 text-xs font-mono-num"
                        >
                          {p.label} ({p.rate === 0 ? "Free" : `${currency}${p.rate}`})
                        </Button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Input
                      placeholder="Location (e.g. Home)"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="h-8 bg-background text-xs"
                    />
                    <div className="relative">
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        placeholder="Rate"
                        value={rate}
                        onChange={(e) => setRate(sanitizeDecimalInput(e.target.value))}
                        className="h-8 bg-background text-xs font-mono-num pr-14"
                        aria-label="Electricity rate per kWh"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground pointer-events-none">
                        {currency}/kWh
                      </span>
                    </div>
                  </div>
                </div>

                {/* Optional Odometer & Notes Toggle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowExtras((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showExtras ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    <span>{showExtras ? "Hide" : "Add"} odometer &amp; notes (optional)</span>
                  </button>

                  {showExtras && (
                    <div className="mt-2.5 space-y-2.5 pt-2 border-t border-primary/15">
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          placeholder="Start km"
                          value={startOdo}
                          onChange={(e) => setStartOdo(e.target.value)}
                          className="h-8 bg-background text-xs font-mono-num"
                        />
                        <Input
                          type="number"
                          placeholder="End km"
                          value={endOdo}
                          onChange={(e) => setEndOdo(e.target.value)}
                          className="h-8 bg-background text-xs font-mono-num"
                        />
                      </div>
                      <Textarea
                        placeholder="Optional notes for this date..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={2}
                        className="bg-background text-xs"
                      />
                    </div>
                  )}
                </div>

                {/* Live Calculation Strip */}
                <div className="flex items-center gap-2 rounded-lg bg-background/80 border border-border/70 px-3 py-2 text-xs font-mono-num">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  {calc ? (
                    <span>
                      +{calc.addedPercentage}% • {formatNumber(calc.gridUnits, 2)} units •{" "}
                      <strong className="text-primary">
                        {formatCurrency(calc.totalCost, currency)}
                      </strong>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      End % must be higher than Start %
                    </span>
                  )}
                </div>

                <ChargePulseButton
                  type="submit"
                  loading={submitting}
                  disabled={!calc || !targetScooter}
                  className="w-full"
                >
                  <Zap className="h-4 w-4 fill-current" />
                  <span>
                    {submitting
                      ? "Saving..."
                      : `Save Log for ${formatDateShort(selectedDate)}`}
                  </span>
                </ChargePulseButton>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deletingSession}
        onOpenChange={(open) => !open && !isDeleting && setDeletingSession(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Charging Log?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingSession
                ? `Remove the ${formatDateShort(deletingSession.date.toDate())} session (+${deletingSession.addedPercentage}%, ${formatCurrency(deletingSession.totalCost, currency)}) permanently?`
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
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

