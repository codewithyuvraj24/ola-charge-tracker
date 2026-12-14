"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { SUPPORT_URL } from "@/lib/site";
import { calculateSession } from "@/lib/ev/calculations";
import { STATE_TARIFF_PRESETS, effectiveRateFromBill, averageRateForSlab } from "@/lib/ev/tariff";
import { formatCurrency, formatNumber, sanitizeDecimalInput, sanitizePctInput } from "@/lib/utils";
import { ChargePulseButton } from "@/components/shared/uiverse";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Zap, ArrowRight, Play } from "lucide-react";

const SCOOTER_PRESETS = [
  { label: "S1 Pro", capacity: 4 },
  { label: "S1 Air", capacity: 3 },
  { label: "S1 X", capacity: 2 },
];

const CHARGE_PRESETS = [
  { label: "20% → 80%", s: "20", e: "80" },
  { label: "20% → 100%", s: "20", e: "100" },
  { label: "10% → 100%", s: "10", e: "100" },
];

const FAQS = [
  {
    q: "Is it really free? Are there any limits?",
    a: "Yes — Ola Charge Tracker is free forever with no limits: unlimited scooters, unlimited charge logs, calendar view, battery-health stats and Excel/CSV exports. No credit card, no trial countdown, no paywalled features. If that ever changes, existing users will be told well in advance.",
  },
  {
    q: "Why is the electricity used from my wall meter a bit more than the battery gained?",
    a: "Chargers turn roughly 10% of the power into heat while charging, so your home meter records a little more than what lands in the battery. We include this so the cost matches your actual electricity bill. You can change the loss percentage in the calculator and in Settings if your charger differs.",
  },
  {
    q: "My electricity bill has slabs and fixed charges. How do I get my real rate?",
    a: "In Settings → Budget & Profile, enter your last bill's amount and total units. We divide them to get your true rate per unit — fixed charges, slab rates and surcharges included — and use that for home charging. You can also pick your state to see indicative slab rates.",
  },
  {
    q: "What if my electricity rate changes later?",
    a: "Updating your rate in Settings only applies to new charges — your older logs keep their original cost, exactly like a real bill would. So your history always matches what you actually paid.",
  },
  {
    q: "How is the petrol savings calculated?",
    a: "We compare your charging cost for the kilometres you logged against a petrol scooter using your petrol price (₹/litre) and mileage (km/litre) — both editable in Settings, and in the calculator above, because prices differ by city.",
  },
  {
    q: "Is my charging data private?",
    a: "Yes. Your scooters and charging history are linked only to your account. We don't sell data or show ads. You can export everything (CSV/Excel) or delete your account and all data at any time from Settings. See our Privacy Policy for details.",
  },
  {
    q: "Can I try it without signing up?",
    a: "Absolutely — tap 'Try the live demo' anywhere on this page. You'll use the real dashboard, calendar and battery-health views filled with sample charges. Nothing is saved; create a free account when you're ready to log your own scooter.",
  },
];

export default function CalculatorPage() {
  const { user } = useAuth();

  // ── Calculator state ────────────────────────────────────────────────
  const [calcStart, setCalcStart] = useState<string>("20");
  const [calcEnd, setCalcEnd] = useState<string>("80");
  const [calcCap, setCalcCap] = useState<number>(4);
  const [calcRate, setCalcRate] = useState<string>("7");
  const [calcLoss, setCalcLoss] = useState<string>("10");
  const [statePresetId, setStatePresetId] = useState<string>("");
  const [useBill, setUseBill] = useState(false);
  const [billAmount, setBillAmount] = useState<string>("");
  const [billUnits, setBillUnits] = useState<string>("");
  const [petrolPrice, setPetrolPrice] = useState<string>("105");
  const [petrolMileage, setPetrolMileage] = useState<string>("45");

  const startNum = calcStart === "" ? null : Number(calcStart);
  const endNum = calcEnd === "" ? null : Number(calcEnd);
  const lossNum = calcLoss === "" ? 10 : Number(calcLoss);
  const billRate = useMemo(
    () =>
      effectiveRateFromBill(
        billAmount ? parseFloat(billAmount) : undefined,
        billUnits ? parseFloat(billUnits) : undefined
      ),
    [billAmount, billUnits]
  );
  const rateNum = useBill && billRate !== null ? billRate : calcRate === "" ? null : Number(calcRate);

  const liveCalc = useMemo(() => {
    if (startNum === null || endNum === null || rateNum === null || endNum <= startNum) {
      return null;
    }
    return calculateSession(startNum, endNum, calcCap, rateNum, Math.min(60, Math.max(0, lossNum || 0)));
  }, [startNum, endNum, calcCap, rateNum, lossNum]);

  const petrolPriceNum = petrolPrice === "" ? null : Number(petrolPrice);
  const petrolMileageNum = petrolMileage === "" ? null : Number(petrolMileage);
  const petrolPerKm =
    petrolPriceNum !== null && petrolMileageNum !== null && petrolMileageNum > 0
      ? petrolPriceNum / petrolMileageNum
      : null;

  const estRangeKm = liveCalc ? liveCalc.energyStored * 32 : 0;
  const estEvCostPerKm = liveCalc && estRangeKm > 0 ? liveCalc.totalCost / estRangeKm : 0;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <header className="border-b border-border sticky top-0 z-50 bg-background pt-safe">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <Zap className="h-3.5 w-3.5 fill-current" />
            </span>
            <span className="font-semibold tracking-tight">Ola Charge</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="/calculator" className="text-foreground transition-colors">Calculator</Link>
            <Link href="/#preview" className="hover:text-foreground transition-colors">The app</Link>
            <a href="#faq" className="hover:text-foreground transition-colors">Questions</a>
          </nav>

          <div className="flex items-center gap-1.5">
            {user ? (
              <Link href="/dashboard">
                <ChargePulseButton size="sm">
                  <span>Open app</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ChargePulseButton>
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden sm:block">
                  <Button variant="ghost" size="sm" className="text-sm">Sign in</Button>
                </Link>
                <Link href="/register">
                  <ChargePulseButton size="sm">Get started</ChargePulseButton>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6">
        {/* Intro */}
        <section className="pt-10 sm:pt-14 pb-8 text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12]">
            What does a charge cost you?
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-xl mx-auto">
            Drag the sliders or type exact numbers. Use your real rate — most homes pay ₹5–9
            per unit — or paste your last electricity bill and we&apos;ll work out the true rate.
          </p>
        </section>

        {/* Calculator */}
        <section className="pb-12">
          <Card className="border-border">
            <CardContent className="space-y-6 pt-5">
              {/* Scooter */}
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Your scooter</Label>
                <div className="grid grid-cols-3 gap-2">
                  {SCOOTER_PRESETS.map((p) => (
                    <Button
                      key={p.label}
                      type="button"
                      size="sm"
                      variant={calcCap === p.capacity ? "default" : "outline"}
                      onClick={() => setCalcCap(p.capacity)}
                      className="h-11 text-xs sm:text-sm"
                    >
                      {p.label} ({p.capacity} kWh)
                    </Button>
                  ))}
                </div>
              </div>

              {/* Battery range */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground">Battery charged</Label>
                  <div className="flex gap-1.5">
                    {CHARGE_PRESETS.map((p) => (
                      <Button
                        key={p.label}
                        type="button"
                        size="sm"
                        variant={calcStart === p.s && calcEnd === p.e ? "secondary" : "outline"}
                        onClick={() => {
                          setCalcStart(p.s);
                          setCalcEnd(p.e);
                        }}
                        className="h-8 px-2.5 text-[11px] font-mono-num"
                      >
                        {p.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-12 shrink-0">From</span>
                  <Slider
                    value={[startNum ?? 0]}
                    min={0}
                    max={95}
                    step={1}
                    onValueChange={([v]) => setCalcStart(String(v))}
                    aria-label="Start battery percent"
                    className="flex-1 py-2"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <Input
                      id="calc-start"
                      type="number"
                      inputMode="numeric"
                      placeholder="20"
                      value={calcStart}
                      onChange={(e) => setCalcStart(sanitizePctInput(e.target.value, 99))}
                      className="h-11 w-[4.5rem] font-mono-num text-center"
                      aria-label="Start battery percent"
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-12 shrink-0">To</span>
                  <Slider
                    value={[endNum ?? 100]}
                    min={5}
                    max={100}
                    step={1}
                    onValueChange={([v]) => setCalcEnd(String(v))}
                    aria-label="End battery percent"
                    className="flex-1 py-2"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <Input
                      id="calc-end"
                      type="number"
                      inputMode="numeric"
                      placeholder="80"
                      value={calcEnd}
                      onChange={(e) => setCalcEnd(sanitizePctInput(e.target.value, 100))}
                      className="h-11 w-[4.5rem] font-mono-num text-center font-semibold text-primary"
                      aria-label="End battery percent"
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                </div>
              </div>

              {/* Rate */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground">Your electricity rate</Label>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant={!useBill ? "secondary" : "outline"}
                      onClick={() => setUseBill(false)}
                      className="h-8 px-2.5 text-[11px]"
                    >
                      Type my rate
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={useBill ? "secondary" : "outline"}
                      onClick={() => setUseBill(true)}
                      className="h-8 px-2.5 text-[11px]"
                    >
                      Use my bill
                    </Button>
                  </div>
                </div>

                {!useBill ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="calc-rate" className="text-[11px] text-muted-foreground">
                        Rate (₹ per unit)
                      </Label>
                      <Input
                        id="calc-rate"
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        placeholder="7"
                        value={calcRate}
                        onChange={(e) => {
                          setCalcRate(sanitizeDecimalInput(e.target.value));
                          setStatePresetId("");
                        }}
                        className="h-11 font-mono-num"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="calc-state" className="text-[11px] text-muted-foreground">
                        Or pick your state
                      </Label>
                      <Select
                        value={statePresetId}
                        onValueChange={(id) => {
                          setStatePresetId(id);
                          const preset = STATE_TARIFF_PRESETS.find((p) => p.id === id);
                          if (preset) setCalcRate(String(averageRateForSlab(200, preset.slabs, 7)));
                        }}
                      >
                        <SelectTrigger id="calc-state" className="h-11 text-sm">
                          <SelectValue placeholder="Choose state…" />
                        </SelectTrigger>
                        <SelectContent>
                          {STATE_TARIFF_PRESETS.map((p) => (
                            <SelectItem key={p.id} value={p.id} className="text-sm">
                              {p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="calc-bill-amt" className="text-[11px] text-muted-foreground">
                          Last bill amount (₹)
                        </Label>
                        <Input
                          id="calc-bill-amt"
                          type="number"
                          inputMode="decimal"
                          placeholder="e.g. 1450"
                          value={billAmount}
                          onChange={(e) => setBillAmount(sanitizeDecimalInput(e.target.value))}
                          className="h-11 font-mono-num"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="calc-bill-units" className="text-[11px] text-muted-foreground">
                          Total units on bill
                        </Label>
                        <Input
                          id="calc-bill-units"
                          type="number"
                          inputMode="decimal"
                          placeholder="e.g. 260"
                          value={billUnits}
                          onChange={(e) => setBillUnits(sanitizeDecimalInput(e.target.value))}
                          className="h-11 font-mono-num"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {billRate !== null
                        ? `Your true rate: ₹${billRate.toFixed(2)} per unit (bill ÷ units — includes fixed charges & slabs).`
                        : "Enter both numbers from your bill and we'll divide them for your true per-unit rate."}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <Label htmlFor="calc-loss" className="text-[11px] text-muted-foreground shrink-0">
                    Charger loss
                  </Label>
                  <Slider
                    value={[lossNum]}
                    min={0}
                    max={25}
                    step={1}
                    onValueChange={([v]) => setCalcLoss(String(v))}
                    aria-label="Charger loss percent"
                    className="flex-1 py-2"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <Input
                      id="calc-loss"
                      type="number"
                      inputMode="numeric"
                      placeholder="10"
                      value={calcLoss}
                      onChange={(e) => setCalcLoss(sanitizePctInput(e.target.value, 60))}
                      className="h-10 w-16 font-mono-num text-center"
                      aria-label="Charger loss percent"
                    />
                    <span className="text-xs text-muted-foreground">%</span>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Most chargers lose ~10% as heat. We include it so the cost matches your meter.
                </p>
              </div>

              {/* Petrol comparison */}
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Petrol comparison — your city&apos;s numbers
                </Label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="calc-petrol-price" className="text-[11px] text-muted-foreground">
                      Petrol (₹/litre)
                    </Label>
                    <Input
                      id="calc-petrol-price"
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      placeholder="105"
                      value={petrolPrice}
                      onChange={(e) => setPetrolPrice(sanitizeDecimalInput(e.target.value))}
                      className="h-11 font-mono-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="calc-petrol-mileage" className="text-[11px] text-muted-foreground">
                      Mileage (km/litre)
                    </Label>
                    <Input
                      id="calc-petrol-mileage"
                      type="number"
                      inputMode="decimal"
                      step="1"
                      placeholder="45"
                      value={petrolMileage}
                      onChange={(e) => setPetrolMileage(sanitizeDecimalInput(e.target.value))}
                      className="h-11 font-mono-num"
                    />
                  </div>
                </div>
              </div>

              {/* Result */}
              <div className="rounded-xl bg-muted/50 px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-muted-foreground">One charge like this costs about</div>
                  <div className="text-3xl font-semibold font-mono-num text-primary mt-0.5">
                    {liveCalc ? formatCurrency(liveCalc.totalCost) : "—"}
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono-num mt-0.5">
                    {liveCalc
                      ? `Adds ${liveCalc.addedPercentage}% battery · uses ${formatNumber(liveCalc.gridUnits, 2)} units at your meter`
                      : "Set a battery range above to calculate"}
                  </div>
                </div>
                {liveCalc && (
                  <div className="text-xs space-y-1 shrink-0">
                    <div className="font-mono-num">
                      Electric: <strong>~{formatCurrency(estEvCostPerKm)}/km</strong>
                    </div>
                    <div className="text-muted-foreground font-mono-num">
                      Petrol: ~{petrolPerKm !== null ? `${formatCurrency(petrolPerKm)}/km` : "—"}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* FAQ */}
        <section id="faq" className="pb-14 scroll-mt-20 space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">Common questions</h2>
          <Card className="border-border">
            <CardContent className="px-4 sm:px-5 py-2">
              <Accordion type="single" collapsible className="w-full">
                {FAQS.map((f, i) => (
                  <AccordionItem key={f.q} value={`faq-${i}`} className={i === FAQS.length - 1 ? "border-b-0" : undefined}>
                    <AccordionTrigger className="text-sm font-medium text-left py-4">{f.q}</AccordionTrigger>
                    <AccordionContent className="text-[13px] text-muted-foreground leading-relaxed pb-4">
                      {f.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </section>

        {/* CTA */}
        <section className="pb-16 text-center space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">Log every real charge — free forever</h2>
          <p className="text-sm text-muted-foreground">Unlimited scooters, logs and exports. No card.</p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
            <Link href={user ? "/dashboard" : "/register"} className="w-full sm:w-auto">
              <ChargePulseButton size="lg" className="w-full sm:w-auto">
                <span>{user ? "Open my dashboard" : "Create free account"}</span>
                <ArrowRight className="h-4 w-4" />
              </ChargePulseButton>
            </Link>
            <Link href="/demo" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto h-12 gap-2">
                <Play className="h-4 w-4" />
                Try the demo first
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 pb-safe">
        <div className="max-w-5xl mx-auto px-4 flex flex-col items-center gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <Zap className="h-3.5 w-3.5 text-primary" />
            <span>Ola Charge Tracker</span>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/calculator" className="hover:text-foreground transition-colors">Calculator</Link>
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms</Link>
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Support</a>
            <Link href="/demo" className="hover:text-foreground transition-colors">Live Demo</Link>
          </nav>
          <p className="text-[11px] text-muted-foreground/70">
            Independent community tracker. Not affiliated with Ola Electric.
          </p>
        </div>
      </footer>
    </div>
  );
}
