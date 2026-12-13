import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "You're offline — Ola Charge Tracker",
  description: "No connection right now. Your previously loaded pages still work offline.",
};

export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-4">
      <div className="max-w-sm text-center space-y-3 py-16">
        <WifiOff className="h-10 w-10 text-primary mx-auto" />
        <h1 className="text-xl font-bold">You&apos;re offline</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Basement parking spots have terrible signal — we feel you. Pages you&apos;ve already
          opened (like your dashboard and quick log) keep working offline and sync when you&apos;re
          back. Reconnect and try again.
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-semibold"
          >
            Open my dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center h-10 px-4 rounded-md border border-border text-sm font-medium"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
