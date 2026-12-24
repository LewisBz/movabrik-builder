"use client";

import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { cn } from "./cn";
import { AlertIcon } from "./icons";

export type CheckboxProps = Omit<ComponentPropsWithRef<"input">, "type"> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
};

export function Checkbox({ label, hint, error, className, id, ref, ...props }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const invalid = Boolean(error);

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={inputId} className="inline-flex cursor-pointer items-start gap-3 text-base text-fg">
        <input
          {...props}
          ref={ref}
          id={inputId}
          type="checkbox"
          aria-invalid={invalid}
          aria-describedby={hint || error ? hintId : undefined}
          className="mt-1 size-5 shrink-0 accent-ink pointer-coarse:size-6"
        />
        <span>{label}</span>
      </label>
      {invalid || hint ? (
        <p id={hintId} className={cn("ml-8 flex items-start gap-1.5 text-sm", invalid ? "text-danger-text" : "text-fg-muted")}>
          {invalid ? <AlertIcon aria-hidden="true" className="mt-0.5 size-4" /> : null}
          <span>{invalid ? error : hint}</span>
        </p>
      ) : null}
    </div>
  );
}
