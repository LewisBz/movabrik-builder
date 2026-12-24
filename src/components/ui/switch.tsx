"use client";

import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { useCopy } from "@/i18n/language-context";
import { cn } from "./cn";
import { UI_COPY } from "./copy";

export type SwitchProps = Omit<ComponentPropsWithRef<"input">, "type" | "role" | "aria-checked"> & {
  label: ReactNode;
  hint?: ReactNode;
};

export function Switch({ label, hint, className, id, ref, ...props }: SwitchProps) {
  const copy = useCopy(UI_COPY);
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={inputId} className="flex cursor-pointer items-center justify-between gap-4 text-base text-fg">
        <span className="flex flex-col">
          <span>{label}</span>
          {hint ? (
            <span id={hintId} className="text-sm text-fg-muted">
              {hint}
            </span>
          ) : null}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <input
            {...props}
            ref={ref}
            id={inputId}
            type="checkbox"
            role="switch"
            aria-describedby={hint ? hintId : undefined}
            className="peer sr-only"
          />
          <span aria-hidden="true" className="hidden text-sm text-fg-muted peer-checked:inline">
            {copy.on}
          </span>
          <span aria-hidden="true" className="text-sm text-fg-muted peer-checked:hidden">
            {copy.off}
          </span>
          <span
            aria-hidden="true"
            className="relative inline-flex h-6 w-11 shrink-0 rounded-pill bg-neutral-400 transition-colors duration-base ease-out peer-checked:bg-ink peer-checked:*:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--color-focus) peer-disabled:opacity-50 forced-colors:border forced-colors:*:bg-[CanvasText]"
          >
            <span className="absolute top-0.5 left-0.5 size-5 rounded-pill bg-surface shadow-float transition-transform duration-base ease-out" />
          </span>
        </span>
      </label>
    </div>
  );
}
