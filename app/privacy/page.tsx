import type { Metadata } from "next";
import Link from "next/link";
import { SUPPORT_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy — Ola Charge Tracker",
  description: "How Ola Charge Tracker handles your account and charging data.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6 text-sm leading-relaxed">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-xs text-muted-foreground mt-1">Last updated: 13 December 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">What we store</h2>
          <p className="text-muted-foreground">
            To run your logbook we store, in Firebase (Google Cloud): your account email and display
            name, your scooter details (model, battery size, rates you set), and the charging logs
            you create (dates, battery percentages, odometer readings, locations, notes and costs).
            We do not collect your precise location, contacts, or device identifiers beyond what
            Firebase needs to keep you signed in.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Why we store it</h2>
          <p className="text-muted-foreground">
            Only to provide the service you signed up for: showing your dashboard, calendar,
            statistics and exports, and keeping your data in sync across your devices. We do not
            sell your data, we do not show advertising, and we do not use your charging history for
            marketing.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Who can see your data</h2>
          <p className="text-muted-foreground">
            Only you, under your account. Service providers (Google Firebase for authentication and
            database hosting) process data on our behalf under their own terms. We do not disclose
            personal data to third parties except where required by law.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Your controls</h2>
          <p className="text-muted-foreground">
            You can export all your charging logs at any time (History → Import/Export, CSV or
            Excel). You can delete individual logs, scooters, or your entire account and all
            associated data from Settings → Delete Account. Account deletion removes your profile,
            scooters and charging sessions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Cookies &amp; local storage</h2>
          <p className="text-muted-foreground">
            We use Firebase Authentication (which may set cookies/session storage to keep you signed
            in) and browser local storage for your theme choice and offline cache. No advertising or
            cross-site tracking cookies are used.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Contact</h2>
          <p className="text-muted-foreground">
            Questions about privacy? Reach us at{" "}
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
              GitHub Issues
            </a>
            . Ola Charge Tracker is an independent community project and is not affiliated with Ola
            Electric.
          </p>
        </section>

        <p className="text-xs text-muted-foreground pt-2">
          <Link href="/" className="text-primary underline underline-offset-2">← Back to home</Link>
        </p>
      </div>
    </main>
  );
}
