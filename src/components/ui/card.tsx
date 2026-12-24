import type { ReactNode } from "react";
import { cn } from "./cn";

export function Card({
  as: Tag = "div",
  className,
  children,
}: Readonly<{ as?: "div" | "section" | "article"; className?: string; children: ReactNode }>) {
  return <Tag className={cn("rounded-card border border-border bg-surface p-6", className)}>{children}</Tag>;
}
