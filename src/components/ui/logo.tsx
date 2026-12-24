import { BRAND_NAME } from "@/config/brand";
import { cn } from "./cn";

export function Logo({ className, showName = true }: Readonly<{ className?: string; showName?: boolean }>) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-lg font-semibold text-mark", className)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0">
        <rect x="2" y="2" width="9" height="9" rx="2" className="fill-mark" />
        <rect x="13" y="2" width="9" height="9" rx="2" className="fill-accent" />
        <rect x="2" y="13" width="20" height="9" rx="2" className="fill-mark-soft" />
      </svg>
      {showName ? <span>{BRAND_NAME}</span> : null}
    </span>
  );
}
