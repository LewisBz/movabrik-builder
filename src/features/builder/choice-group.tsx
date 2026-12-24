"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";

export interface ChoiceOption<T extends string | number> {
  readonly value: T;
  readonly label: ReactNode;
  // A small sample or detail, shown under the label.
  readonly sample?: ReactNode;
  // Why this option cannot be chosen, or null.
  readonly blocked?: string | null;
}

// A radio group with the arrow keys of the radio pattern: one tab stop, the arrows move and choose.
export function ChoiceGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  columns = 1,
  className,
  onHover,
}: {
  readonly label: string;
  readonly options: readonly ChoiceOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly disabled?: boolean;
  readonly columns?: 1 | 2 | 3 | 4;
  readonly className?: string;
  // Called when an option is pointed at or focused, so a preview can load what it shows.
  readonly onHover?: (value: T) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();
  const checkedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    refs.current[index]?.focus();
    if (disabled || option.blocked || option.value === value) return;
    onChange(option.value);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = options.length - 1;
    let target: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") target = index >= last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") target = index <= 0 ? last : index - 1;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = last;
    if (target === null) return;
    event.preventDefault();
    choose(target);
  }

  return (
    <div role="radiogroup" aria-label={label} aria-disabled={disabled || undefined} className={cn("grid gap-2", className, columns === 2 && "grid-cols-2", columns === 3 && "grid-cols-3", columns === 4 && "grid-cols-4")}>
      {options.map((option, index) => {
        const checked = option.value === value;
        const blocked = disabled || Boolean(option.blocked);
        return (
          <button
            key={String(option.value)}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-disabled={blocked || undefined}
            aria-describedby={option.blocked ? `${baseId}-${index}-reason` : undefined}
            tabIndex={index === checkedIndex ? 0 : -1}
            onClick={() => choose(index)}
            onKeyDown={(event) => handleKey(event, index)}
            onPointerEnter={() => onHover?.(option.value)}
            onFocus={() => onHover?.(option.value)}
            className={cn(
              "flex min-h-11 min-w-0 flex-col items-start gap-1.5 rounded-control border p-2 text-left text-sm transition-colors duration-fast ease-out",
              checked ? "border-ink bg-surface text-fg ring-1 ring-ink" : "border-border bg-surface text-fg hover:border-border-strong",
              blocked && "cursor-not-allowed opacity-50",
            )}
          >
            <span className="flex w-full min-w-0 items-center justify-between gap-2 font-medium">
              <span className="min-w-0 wrap-anywhere">{option.label}</span>
              <span aria-hidden="true" className={cn("size-3 shrink-0 rounded-pill border", checked ? "border-ink bg-ink" : "border-border-strong")} />
            </span>
            {option.sample}
            {option.blocked ? (
              <span id={`${baseId}-${index}-reason`} className="text-xs text-fg-muted">
                {option.blocked}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
