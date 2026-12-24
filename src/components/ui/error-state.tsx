"use client";

import { useCopy } from "@/i18n/language-context";
import { Button } from "./button";
import { cn } from "./cn";
import { UI_COPY } from "./copy";
import { AlertIcon } from "./icons";

export type ErrorStateProps = {
  title: string;
  text: string;
  onRetry?: () => void;
  retryLabel?: string;
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

export function ErrorState({ title, text, onRetry, retryLabel, headingLevel = 2, className }: ErrorStateProps) {
  const copy = useCopy(UI_COPY);
  const Heading = headingLevel === 1 ? "h1" : headingLevel === 3 ? "h3" : "h2";
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-3 rounded-card border border-danger-text/30 bg-danger-subtle p-6", className)}>
      <div className="flex items-center gap-2 text-danger-text">
        <AlertIcon aria-hidden="true" className="size-5" />
        <Heading className="font-display text-xl font-semibold text-fg">{title}</Heading>
      </div>
      <p className="text-base text-fg-muted">{text}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={() => onRetry()}>
          {retryLabel ?? copy.tryAgain}
        </Button>
      ) : null}
    </div>
  );
}
