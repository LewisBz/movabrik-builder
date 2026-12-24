import type { ReactNode } from "react";
import { cn } from "./cn";

export type BadgeTone = "neutral" | "accent" | "success" | "danger" | "warning";

const tones: Record<BadgeTone, string> = {
  neutral: "border-border bg-surface-sunken text-fg-muted",
  accent: "border-accent bg-accent-subtle text-fg",
  success: "border-success-text/30 bg-success-subtle text-success-text",
  danger: "border-danger-text/30 bg-danger-subtle text-danger-text",
  warning: "border-warning-text/30 bg-warning-subtle text-warning-text",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: Readonly<{ tone?: BadgeTone; className?: string; children: ReactNode }>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
