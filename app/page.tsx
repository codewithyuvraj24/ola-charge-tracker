"use client";

import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { SUPPORT_URL } from "@/lib/site";
import { ChargePulseButton } from "@/components/shared/uiverse";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Zap, ArrowRight, Calculator, Play } from "lucide-react";

const previewRows = [
  { range: "20% → 80%", meta: "Today · Home · 2.67 units", cost: "₹17.40" },
  { range: "25% → 100%", meta: "6 days ago · Home · 3.33 units", cost: "₹21.65" },
  { range: "30% → 85%", meta: "11 days ago · Office · Free", cost: "Free" },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="border-b border-border sticky top-0 z-50 bg-background pt-safe">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <Zap className="h-3.5 w-3.5 fill-current" />
            </span>
            <span className="font-semibold tracking-tight">Ola Charge</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="/calculator" className="hover:text-foreground transition-colors">Calculator</Link>
            <Link href="/demo" className="hover:text-foreground transition-colors">Live demo</Link>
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
        {/* Hero */}
        <section className="pt-12 sm:pt-16 pb-10 text-center space-y-4">
          <h1 className="text-3xl sm:text-[2.75rem] font-semibold tracking-tight leading-[1.12]">
            Know exactly what one full charge costs you, in rupees.
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-xl mx-auto">
            A simple logbook for your Ola scooter. Log a charge in seconds, see what you&apos;re
            really spending, how your battery is doing, and what you save over petrol.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
            <Link href={user ? "/dashboard" : "/register"} className="w-full sm:w-auto">
              <ChargePulseButton size="lg" className="w-full sm:w-auto">
                <span>{user ? "Go to my dashboard" : "Start free logbook"}</span>
                <ArrowRight className="h-4 w-4" />
              </ChargePulseButton>
            </Link>
            <Link href="/demo" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto h-12 gap-2">
                <Play className="h-4 w-4" />
                Try the live demo
              </Button>
            </Link>
          </div>
          <p className="text-xs text-muted-foreground">
            Free forever · unlimited scooters &amp; logs · no card · works offline
          </p>
        </section>

        {/* Preview */}
        <section id="preview" className="pb-14 scroll-mt-20 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">See the actual logbook</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Open the live demo — the real dashboard, calendar and battery-health views with
              sample charges. Nothing is saved, no sign-up needed.
            </p>
          </div>

          <Card className="border-border">
            <CardContent className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-center">
                <div className="rounded-lg bg-muted/50 px-2 py-3">
                  <div className="text-[10px] sm:text-[11px] text-muted-foreground">This month</div>
                  <div className="text-base sm:text-lg font-semibold font-mono-num mt-0.5">₹212.40</div>
                  <div className="text-[10px] text-muted-foreground">5 charges</div>
                </div>
                <div className="rounded-lg bg-muted/50 px-2 py-3">
                  <div className="text-[10px] sm:text-[11px] text-muted-foreground">Per kilometre</div>
                  <div className="text-base sm:text-lg font-semibold font-mono-num mt-0.5">₹0.52/km</div>
                  <div className="text-[10px] text-muted-foreground">416 km tracked</div>
                </div>
                <div className="rounded-lg bg-muted/50 px-2 py-3">
                  <div className="text-[10px] sm:text-[11px] text-muted-foreground">Saved vs petrol</div>
                  <div className="text-base sm:text-lg font-semibold font-mono-num mt-0.5 text-primary">₹754</div>
                  <div className="text-[10px] text-muted-foreground">vs ₹105/L petrol</div>
                </div>
              </div>

              <div className="divide-y divide-border">
                {previewRows.map((row) => (
                  <div key={row.range} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium font-mono-num">{row.range}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{row.meta}</div>
                    </div>
                    <div className="text-sm font-semibold font-mono-num shrink-0">{row.cost}</div>
                  </div>
                ))}
              </div>

              <Link href="/demo" className="block">
                <ChargePulseButton size="lg" className="w-full">
                  <Play className="h-4 w-4 fill-current" />
                  <span>Open the live demo</span>
                  <ArrowRight className="h-4 w-4" />
                </ChargePulseButton>
              </Link>
            </CardContent>
          </Card>
        </section>

        {/* Calculator teaser */}
        <section className="pb-14 space-y-5">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">Work out your charge cost first</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Battery %, your electricity rate (or a state preset), charger loss and a petrol
              comparison — takes ten seconds.
            </p>
          </div>
          <div className="text-center">
            <Link href="/calculator">
              <Button variant="outline" size="lg" className="h-12 gap-2">
                <Calculator className="h-4 w-4" />
                Open the cost calculator
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <p className="text-[11px] text-muted-foreground mt-3">
              <Link href="/calculator#faq" className="underline underline-offset-2">
                Common questions
              </Link>{" "}
              are with the calculator.
            </p>
          </div>
        </section>

        {/* Final CTA */}
        <section className="pb-16 text-center space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">Start tracking — it&apos;s free forever</h2>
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
