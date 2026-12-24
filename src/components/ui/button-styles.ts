import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium pressable disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-on-ink hover:bg-ink-soft forced-colors:border",
  secondary: "border border-border-strong bg-surface text-fg hover:bg-surface-sunken",
  ghost: "text-fg hover:bg-surface-sunken",
  danger: "bg-danger text-on-danger hover:bg-danger/90 forced-colors:border",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-8 px-3 text-sm",
  md: "min-h-10 px-4 text-base",
  lg: "min-h-12 px-6 text-lg",
};

const iconSizes: Record<ButtonSize, string> = {
  sm: "size-8 p-0",
  md: "size-10 p-0",
  lg: "size-12 p-0",
};

// One of a few options that stay on screen, such as a period. The chosen one is outlined in ink, like every other
// choice in the app: filled ink is kept for the main action of a screen.
export function choiceClassName(chosen: boolean, className?: string): string {
  return cn(
    "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-control border bg-surface px-3 text-sm font-medium pressable pointer-coarse:min-h-11 pointer-coarse:min-w-11",
    chosen ? "border-ink text-fg ring-1 ring-ink" : "border-border-strong text-fg-muted hover:bg-surface-sunken hover:text-fg",
    className,
  );
}

export function buttonClassName({
  variant = "primary",
  size = "md",
  iconOnly = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
}): string {
  return cn(base, variants[variant], iconOnly ? iconSizes[size] : sizes[size], className);
}
