import type { ReactNode } from "react";
import { cn } from "./cn";

export type EmptyStateProps = {
  title: string;
  text: ReactNode;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

export function EmptyState({ title, text, action, headingLevel = 2, className }: EmptyStateProps) {
  const Heading = headingLevel === 1 ? "h1" : headingLevel === 3 ? "h3" : "h2";
  return (
    <div className={cn("flex flex-col items-start gap-3 rounded-card border border-dashed border-border-strong bg-surface p-8", className)}>
      <Heading className="font-display text-xl font-semibold text-fg">{title}</Heading>
      <p className="max-w-prose text-base text-fg-muted">{text}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
