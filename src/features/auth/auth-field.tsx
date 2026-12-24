"use client";

import { useId, type ReactNode } from "react";
import { AlertIcon } from "@/components/ui";

export interface ControlProps {
  readonly id: string;
  readonly invalid: boolean;
  readonly describedBy: string | undefined;
}

// A labelled field of the sign-in pages. Unlike Field, it keeps no empty line for a hint or an error: a message shows
// when it is needed and may push what is below it, so the gap between two fields is the same everywhere.
export function AuthField({
  label,
  required = false,
  error,
  hint,
  children,
}: Readonly<{
  label: string;
  required?: boolean;
  error?: ReactNode;
  hint?: string;
  children: (control: ControlProps) => ReactNode;
}>) {
  const id = useId();
  const invalid = Boolean(error);
  const describedBy = invalid ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
        {required ? (
          <span aria-hidden="true" className="text-danger-text">
            {" *"}
          </span>
        ) : null}
      </label>
      {children({ id, invalid, describedBy })}
      {invalid ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-danger-text">
          <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
