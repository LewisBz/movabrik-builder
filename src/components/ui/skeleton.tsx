import { cn } from "./cn";

export function Skeleton({ className }: Readonly<{ className?: string }>) {
  return <div aria-hidden="true" className={cn("motion-safe:animate-pulse rounded-control bg-surface-sunken", className)} />;
}
