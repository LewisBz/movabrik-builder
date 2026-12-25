"use client";

import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { useCopy } from "@/i18n/language-context";
import { cn } from "./cn";
import { UI_COPY } from "./copy";
import { AlertIcon } from "./icons";

type FieldContextValue = {
  id: string;
  invalid: boolean;
  required: boolean;
  describedBy: string | undefined;
  maxLength: number | undefined;
  setLength: (length: number) => void;
};

const FieldContext = createContext<FieldContextValue | null>(null);

export type FieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  optional?: boolean;
  counter?: boolean;
  maxLength?: number;
  // Shows the limit in the counter without stopping the typing: a longer value is then reported as invalid.
  softLimit?: boolean;
  className?: string;
  // Keeps the label for assistive technology only, where the control's surroundings already say what it is.
  hideLabel?: boolean;
  // Actions shown under the control, on the same row as the counter. An error then sits above them.
  footer?: ReactNode;
  children: ReactNode;
};

export function Field({
  label,
  hint,
  error,
  required = false,
  optional = false,
  counter = false,
  maxLength,
  softLimit = false,
  className,
  hideLabel = false,
  footer,
  children,
}: FieldProps) {
  const copy = useCopy(UI_COPY);
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const counterId = `${id}-counter`;
  const [length, setLength] = useState(0);
  const invalid = Boolean(error);

  const describedBy =
    [invalid ? errorId : hint ? hintId : null, counter ? counterId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <FieldContext.Provider value={{ id, invalid, required, describedBy, maxLength: softLimit ? undefined : maxLength, setLength }}>
      <div className={cn("flex flex-col gap-2", className)}>
        <label htmlFor={id} className={cn("flex items-baseline gap-1 text-sm font-medium text-fg", hideLabel && "sr-only")}>
          <span>{label}</span>
          {required ? (
            <span aria-hidden="true" className="text-danger-text">
              *
            </span>
          ) : null}
          {optional ? (
            <>
              {" "}
              <span className="font-normal text-fg-muted">{copy.optional}</span>
            </>
          ) : null}
        </label>
        {children}
        {footer && invalid ? <FieldError id={errorId}>{error}</FieldError> : null}
        <div className={cn("flex min-h-5 justify-between gap-3 text-sm", footer ? "items-center" : "items-start")}>
          <div className="min-w-0 flex-1">
            {footer ?? (invalid ? (
              <FieldError id={errorId}>{error}</FieldError>
            ) : hint ? (
              <p id={hintId} className="text-fg-muted">
                {hint}
              </p>
            ) : null)}
          </div>
          {counter ? (
            <p
              id={counterId}
              className="shrink-0 text-right tabular-nums text-fg-subtle"
              // The room of its longest number from the start, so what is beside it does not move while typing.
              style={maxLength === undefined ? undefined : { minWidth: `${2 * String(maxLength).length + 1}ch` }}
            >
              {length}
              {maxLength !== undefined ? `/${maxLength}` : null}
            </p>
          ) : null}
        </div>
      </div>
    </FieldContext.Provider>
  );
}

function FieldError({ id, children }: Readonly<{ id: string; children: ReactNode }>) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm text-danger-text">
      <AlertIcon aria-hidden="true" className="mt-0.5 size-4" />
      <span>{children}</span>
    </p>
  );
}

export function useFieldControl(value: unknown, defaultValue: unknown): FieldContextValue | null {
  const field = useContext(FieldContext);
  const setLength = field?.setLength;

  useEffect(() => {
    setLength?.(String(value ?? defaultValue ?? "").length);
  }, [setLength, value, defaultValue]);

  return field;
}

