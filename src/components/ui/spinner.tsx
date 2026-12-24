"use client";

import { useCopy } from "@/i18n/language-context";
import { cn } from "./cn";
import { UI_COPY } from "./copy";

// An empty label is for a spinner next to a text that already says what is happening.
export function Spinner({
  label,
  className,
}: Readonly<{ label?: string; className?: string }>) {
  const copy = useCopy(UI_COPY);
  return (
    <span role="status" className={cn("inline-flex shrink-0 items-center", className)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 motion-safe:animate-[spin_700ms_linear_infinite]">
        <circle cx="12" cy="12" r="9" className="stroke-current opacity-25" strokeWidth="2.5" />
        <path d="M21 12a9 9 0 0 0-9-9" className="stroke-current" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {label === "" ? null : <span className="sr-only">{label ?? copy.loading}</span>}
    </span>
  );
}
