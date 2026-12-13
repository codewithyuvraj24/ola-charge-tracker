"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

/**
 * Primary CTA — flat, themed with shadcn `--primary` tokens. API unchanged.
 */
export interface ChargePulseButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  size?: "sm" | "md" | "lg";
}

export const ChargePulseButton = React.forwardRef<
  HTMLButtonElement,
  ChargePulseButtonProps
>(({ className, children, loading = false, disabled, size = "md", ...props }, ref) => {
  const sizeClasses =
    size === "sm"
      ? "h-8 px-3.5 text-xs rounded-md"
      : size === "lg"
      ? "h-12 px-7 text-sm sm:text-base rounded-lg"
      : "h-10 px-4 text-sm rounded-md";

  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold",
        "bg-primary text-primary-foreground",
        "hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50 ios-touch select-none",
        sizeClasses,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
});
ChargePulseButton.displayName = "ChargePulseButton";

/**
 * Uiverse-inspired segmented EV battery cell loader.
 */
export function BatteryChargeLoader({
  label = "Syncing telemetry...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3", className)}>
      <div className="relative flex items-center">
        <div className="flex items-center gap-1 rounded-md border border-border bg-card p-1.5">
          <span className="h-5 w-2 rounded-[2px] bg-primary uiverse-cell-1" />
          <span className="h-5 w-2 rounded-[2px] bg-primary uiverse-cell-2" />
          <span className="h-5 w-2 rounded-[2px] bg-primary uiverse-cell-3" />
          <span className="h-5 w-2 rounded-[2px] bg-primary uiverse-cell-4" />
        </div>
        <div className="h-2.5 w-1 rounded-r-sm bg-border" />
      </div>
      {label && (
        <span className="text-xs font-medium text-muted-foreground tracking-tight">
          {label}
        </span>
      )}
    </div>
  );
}

/**
 * Uiverse-inspired live telemetry beacon pill.
 */
export function LiveStatusPill({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground",
        className
      )}
    >
      <span className="relative flex h-2 w-2">
        <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
      </span>
      <span>{label}</span>
    </div>
  );
}
