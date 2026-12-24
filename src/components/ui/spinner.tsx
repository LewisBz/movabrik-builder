import { cn } from "./cn";

export function Spinner({
  label = "Loading",
  className,
}: Readonly<{ label?: string; className?: string }>) {
  return (
    <span role="status" className={cn("inline-flex shrink-0 items-center", className)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 motion-safe:animate-[spin_700ms_linear_infinite]">
        <circle cx="12" cy="12" r="9" className="stroke-current opacity-25" strokeWidth="2.5" />
        <path d="M21 12a9 9 0 0 0-9-9" className="stroke-current" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      {label === "" ? null : <span className="sr-only">{label}</span>}
    </span>
  );
}
