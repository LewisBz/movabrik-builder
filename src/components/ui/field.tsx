"use client";

import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { cn } from "./cn";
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
  className?: string;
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
  className,
  children,
}: FieldProps) {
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
    <FieldContext.Provider value={{ id, invalid, required, describedBy, maxLength, setLength }}>
      <div className={cn("flex flex-col gap-2", className)}>
        <label htmlFor={id} className="flex items-baseline gap-1 text-sm font-medium text-fg">
          <span>{label}</span>
          {required ? (
            <span aria-hidden="true" className="text-danger-text">
              *
            </span>
          ) : null}
          {optional ? (
            <>
              {" "}
              <span className="font-normal text-fg-muted">(optional)</span>
            </>
          ) : null}
        </label>
        {children}
        <div className="flex min-h-5 items-start justify-between gap-3 text-sm">
          <div className="min-w-0 flex-1">
            {invalid ? (
              <p id={errorId} className="flex items-start gap-1.5 text-danger-text">
                <AlertIcon aria-hidden="true" className="mt-0.5 size-4" />
                <span>{error}</span>
              </p>
            ) : hint ? (
              <p id={hintId} className="text-fg-muted">
                {hint}
              </p>
            ) : null}
          </div>
          {counter ? (
            <p id={counterId} className="shrink-0 tabular-nums text-fg-subtle">
              {length}
              {maxLength !== undefined ? `/${maxLength}` : null}
            </p>
          ) : null}
        </div>
      </div>
    </FieldContext.Provider>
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

