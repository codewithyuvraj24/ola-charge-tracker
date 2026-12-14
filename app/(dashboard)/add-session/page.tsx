"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { useScooter } from "@/providers/scooter-provider";
import { addChargingSession } from "@/lib/firebase/firestore";
import { calculateSession, effectiveHomeRate } from "@/lib/ev/calculations";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  parseLocalDateInput,
  sanitizeDecimalInput,
  sanitizePctInput,
  toLocalDateInputValue,
} from "@/lib/utils";
import { DEFAULT_TARIFF_PRESETS, LOCATION_TYPES } from "@/lib/ev/types";
import { validateSessionInput, firstValidationError, type SessionFieldErrors } from "@/lib/ev/validation";
import { ChargingCalendar } from "@/components/ev/charging-calendar";
import { ChargePulseButton } from "@/components/shared/uiverse";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Zap,
  BatteryCharging,
  MapPin,
  CalendarDays,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";

const QUICK_RANGES = [
  { label: "20% → 80%", s: 20, e: 80 },
  { label: "20% → 100%", s: 20, e: 100 },
  { label: "10% → 100%", s: 10, e: 100 },
];

export default function AddSessionPage() {
  const router = useRouter();
  const { user, userProfile } = useAuth();
  const { scooter, refreshScooter, sessions, refreshSessions } = useScooter();

  const currency = userProfile?.currency || "₹";
  const presets = userProfile?.tariffPresets?.length
    ? userProfile.tariffPresets
    : DEFAULT_TARIFF_PRESETS;

  const [dateStr, setDateStr] = useState(() => toLocalDateInputValue());
  const [calendarOpen, setCalendarOpen] = useState(false);

  const [startPct, setStartPct] = useState<string>("");
  const [endPct, setEndPct] = useState<string>("");
  const [rate, setRate] = useState<string>(() =>
    String(effectiveHomeRate(userProfile, scooter?.electricityRate ?? 12))
  );

  const [startOdo, setStartOdo] = useState<string>(
    scooter?.currentOdometer ? String(scooter.currentOdometer) : ""
  );
  const [lastOdoHint, setLastOdoHint] = useState<number | null>(
    scooter?.currentOdometer ?? null
  );
  const [endOdo, setEndOdo] = useState<string>("");
  const [location, setLocation] = useState<string>("Home");
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<SessionFieldErrors>({});

  const activeScooterId = scooter?.id;
  const activeScooterRate = scooter?.electricityRate;
  const activeScooterOdometer = scooter?.currentOdometer;

  useEffect(() => {
    if (activeScooterRate !== undefined) {
      setRate(String(effectiveHomeRate(userProfile, activeScooterRate)));
    }
    const withOdo = sessions.find(
      (s) => s.scooterId === activeScooterId && typeof s.endOdometer === "number" && s.endOdometer > 0
    );
    const bestOdo = withOdo?.endOdometer ?? activeScooterOdometer ?? null;
    if (bestOdo) {
      setStartOdo((prev) => prev || String(bestOdo));
    }
    setLastOdoHint(bestOdo);
  }, [activeScooterId, activeScooterRate, activeScooterOdometer, sessions, userProfile]);

  const selectedDate = useMemo(() => parseLocalDateInput(dateStr), [dateStr]);
  const todayStr = toLocalDateInputValue();
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalDateInputValue(d);
  }, []);

  const startPctNum = startPct === "" ? null : Number(startPct);
  const endPctNum = endPct === "" ? null : Number(endPct);
  const rateNum = rate === "" ? null : Number(rate);

  const calc = useMemo(() => {
    const capacity = scooter?.batteryCapacity || 4;
    const loss = scooter?.chargingLoss ?? 10;

    const sOdo = startOdo ? parseFloat(startOdo) : undefined;
    const eOdo = endOdo ? parseFloat(endOdo) : undefined;

    if (
      startPctNum === null ||
      endPctNum === null ||
      rateNum === null ||
      endPctNum <= startPctNum
    ) {
      return null;
    }
    return calculateSession(startPctNum, endPctNum, capacity, rateNum, loss, sOdo, eOdo);
  }, [startPctNum, endPctNum, rateNum, scooter, startOdo, endOdo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !scooter) return;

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
        scooter
      );

      await Promise.all([refreshScooter(), refreshSessions()]);
      toast.success("Charging session logged successfully!");
      router.push("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record session";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <BatteryCharging className="h-4 w-4" />
            <span>Log Charge</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-0.5">Add Charging Session</h1>
          <p className="text-xs text-muted-foreground">
            {scooter?.name} • {scooter?.model} ({scooter?.batteryCapacity} kWh)
          </p>
        </div>

        <Link href="/calendar">
          <Button variant="outline" size="sm" className="text-xs gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-primary" />
            <span>Full Charging Calendar</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. Charging Date with Visual Calendar Picker */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <CalendarDays className="h-4 w-4 text-primary" />
                <span>1. Charging Date</span>
              </div>
              <Badge variant="outline" className="font-mono-num text-xs">
                {formatDate(selectedDate)}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={dateStr === todayStr ? "default" : "outline"}
                onClick={() => setDateStr(todayStr)}
                className="h-8 text-xs"
              >
                Today
              </Button>
              <Button
                type="button"
                size="sm"
                variant={dateStr === yesterdayStr ? "default" : "outline"}
                onClick={() => setDateStr(yesterdayStr)}
                className="h-8 text-xs"
              >
                Yesterday
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCalendarOpen(true)}
                className="h-8 text-xs gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Pick on Calendar</span>
              </Button>
              <Input
                id="session-date"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="h-8 w-auto text-xs font-mono-num ml-auto"
                aria-label="Charging date"
              />
            </div>
          </CardContent>
        </Card>

        {/* 2. Battery % */}
        <Card>
          <CardHeader className="p-4 pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-semibold">2. Battery Percentage</CardTitle>
                <CardDescription className="text-xs">
                  Tap a preset or enter start &amp; end %
                </CardDescription>
              </div>
              <div className="flex gap-1.5">
                {QUICK_RANGES.map((p) => {
                  const active = startPct === String(p.s) && endPct === String(p.e);
                  return (
                    <Button
                      key={p.label}
                      type="button"
                      variant={active ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setStartPct(String(p.s));
                        setEndPct(String(p.e));
                      }}
                      className="h-7 px-2.5 text-xs font-mono-num"
                    >
                      {p.label}
                    </Button>
                  );
                })}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="start-pct" className="text-xs">
                  Start Battery (%)
                </Label>
                <Input
                  id="start-pct"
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
                  className="font-mono-num font-semibold h-12 sm:h-10 text-base sm:text-sm"
                  required
                />
                {fieldErrors.startPercentage && (
                  <p className="text-[11px] text-destructive">{fieldErrors.startPercentage}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="end-pct" className="text-xs">
                  End Battery (%)
                </Label>
                <Input
                  id="end-pct"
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
                  className="font-mono-num font-semibold text-primary h-12 sm:h-10 text-base sm:text-sm"
                  required
                />
                {fieldErrors.endPercentage && (
                  <p className="text-[11px] text-destructive">{fieldErrors.endPercentage}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 3. Location & Tariff */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                3. Location &amp; Electricity Rate
              </span>
              <Badge variant="outline" className="font-mono-num text-[10px]">
                {location || "Custom"} • {currency}{rate || "0"}/kWh
              </Badge>
            </div>
            {/* Canonical location types — one tap, consistent stats */}
            <div className="flex flex-wrap gap-1.5">
              {LOCATION_TYPES.map((t) => (
                <Button
                  key={t}
                  type="button"
                  size="sm"
                  variant={location.toLowerCase() === t.toLowerCase() ? "default" : "outline"}
                  onClick={() => setLocation(t)}
                  className="h-10 sm:h-8 px-3 text-xs ios-touch"
                >
                  {t}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => {
                const isSelected =
                  location.toLowerCase() === p.location.toLowerCase() &&
                  rate !== "" &&
                  Number(rate) === Number(p.rate);
                return (
                  <Button
                    key={p.id}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    onClick={() => {
                      setLocation(p.location);
                      setRate(String(p.rate));
                    }}
                    className="h-10 sm:h-8 px-3 text-xs ios-touch"
                  >
                    <span>{p.label}</span>
                    <span className="ml-1.5 font-mono-num opacity-80">
                      {p.rate === 0 ? "Free" : `${currency}${p.rate}`}
                    </span>
                  </Button>
                );
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <Label htmlFor="session-loc" className="text-xs">
                  Location
                </Label>
                <Input
                  id="session-loc"
                  placeholder="e.g. Home, Office, Hypercharger"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="session-rate" className="text-xs">
                  Electricity Rate ({currency}/kWh)
                </Label>
                <Input
                  id="session-rate"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="0"
                  placeholder="e.g. 12"
                  value={rate}
                  onChange={(e) => {
                    setRate(sanitizeDecimalInput(e.target.value));
                    setFieldErrors((p) => ({ ...p, electricityRate: undefined }));
                  }}
                  aria-invalid={!!fieldErrors.electricityRate}
                />
                {fieldErrors.electricityRate && (
                  <p className="text-[11px] text-destructive">{fieldErrors.electricityRate}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 4. Optional Odometer & Notes */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="text-xs font-semibold text-foreground">
              4. Odometer &amp; Notes <span className="font-normal text-muted-foreground">(Optional)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="start-odo" className="text-xs">
                    Start Odometer (km)
                  </Label>
                  {lastOdoHint !== null && (
                    <span className="text-[10px] text-primary font-mono-num">
                      Last: {lastOdoHint} km
                    </span>
                  )}
                </div>
                <Input
                  id="start-odo"
                  type="number"
                  placeholder="e.g. 1200"
                  value={startOdo}
                  onChange={(e) => setStartOdo(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="end-odo" className="text-xs">
                  End Odometer (km)
                </Label>
                <Input
                  id="end-odo"
                  type="number"
                  placeholder="e.g. 1285"
                  value={endOdo}
                  onChange={(e) => {
                    setEndOdo(e.target.value);
                    setFieldErrors((p) => ({ ...p, endOdometer: undefined }));
                  }}
                  aria-invalid={!!fieldErrors.endOdometer}
                />
                {fieldErrors.endOdometer && (
                  <p className="text-[11px] text-destructive">{fieldErrors.endOdometer}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="session-notes" className="text-xs">
                Notes
              </Label>
              <Textarea
                id="session-notes"
                placeholder="Optional ride or charging notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Live Cost Preview & Submit */}
        <div className="rounded-lg border border-primary/25 bg-primary/5 p-3.5 flex items-center justify-between gap-2 text-xs sm:text-sm font-mono-num">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
            {calc ? (
              <span>
                +{calc.addedPercentage}% • {formatNumber(calc.gridUnits, 2)} units •{" "}
                <strong className="text-primary">{formatCurrency(calc.totalCost, currency)}</strong>
              </span>
            ) : (
              <span className="text-muted-foreground">End % must be higher than Start %</span>
            )}
          </div>
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {formatDate(selectedDate)}
          </span>
        </div>

        <div className="sticky bottom-[76px] md:static bg-background/95 py-2 -mx-1 px-1 z-20">
          <ChargePulseButton
            type="submit"
            size="lg"
            loading={submitting}
            disabled={!calc}
            className="w-full h-14 sm:h-12 text-base"
          >
          {submitting ? (
            <span>Saving Session...</span>
          ) : (
            <>
              <Zap className="h-4 w-4 fill-current" />
              <span>Save Charging Record</span>
            </>
          )}
          </ChargePulseButton>
        </div>
      </form>

      {/* Calendar Picker Modal */}
      <Dialog open={calendarOpen} onOpenChange={setCalendarOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              Select Charging Date
            </DialogTitle>
            <DialogDescription className="text-xs">
              Days with green dots already have recorded charging logs.
            </DialogDescription>
          </DialogHeader>

          <ChargingCalendar
            compact
            sessions={sessions}
            selectedDate={selectedDate}
            onSelectDate={(d) => {
              setDateStr(toLocalDateInputValue(d));
              setCalendarOpen(false);
            }}
            currency={currency}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
