import type { Metadata } from "next";
import Link from "next/link";
import { SUPPORT_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Use — Ola Charge Tracker",
  description: "Terms for using the free Ola Charge Tracker logbook.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6 text-sm leading-relaxed">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Terms of Use</h1>
          <p className="text-xs text-muted-foreground mt-1">Last updated: 13 December 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">The service</h2>
          <p className="text-muted-foreground">
            Ola Charge Tracker is a free charging-cost logbook for electric scooter owners. It is
            provided free of charge, currently without limits on scooters, logs or exports. The
            service may evolve over time; material changes affecting existing users will be
            communicated in advance where reasonably possible.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Your account</h2>
          <p className="text-muted-foreground">
            You are responsible for keeping your sign-in details secure and for the accuracy of the
            readings you log (battery percentages, odometer values, electricity rates). Please use
            a valid email address you control so account recovery works.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Estimates, not meter readings</h2>
          <p className="text-muted-foreground">
            Costs shown by the app are estimates computed from the rates, battery sizes and charger
            losses you provide (or your electricity bill figures). They are intended to be close to
            your real bill, but they do not replace your electricity meter or your DISCOM bill.
            Battery-health figures are derived from the charge windows you log and are indicative
            only — they are not a measurement of cell condition.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Acceptable use</h2>
          <p className="text-muted-foreground">
            Please don&apos;t misuse the service, attempt to access other users&apos; data, or
            disrupt the service for others. We may suspend accounts that do.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Availability &amp; liability</h2>
          <p className="text-muted-foreground">
            The service is provided “as is” without warranties of any kind. To the maximum extent
            permitted by law, we are not liable for indirect or consequential losses arising from
            use of the service, including reliance on cost estimates. Back up your logs with an
            export if they matter to you.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Termination &amp; deletion</h2>
          <p className="text-muted-foreground">
            You may stop using the service at any time and delete your account and data from
            Settings. We may discontinue the service with reasonable notice.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Contact</h2>
          <p className="text-muted-foreground">
            Questions? Reach us at{" "}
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
