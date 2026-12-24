"use client";

import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";
import { useFieldControl } from "./field";
import { controlClassName } from "./form-control";
import { ChevronDownIcon } from "./icons";

export type SelectProps = ComponentPropsWithRef<"select">;

export function Select({ className, value, defaultValue, id, ref, children, ...props }: SelectProps) {
  const field = useFieldControl(value, defaultValue);
  return (
    <span className="relative block">
      <select
        {...props}
        ref={ref}
        id={id ?? field?.id}
        value={value}
        defaultValue={defaultValue}
        required={props.required ?? field?.required}
        aria-describedby={props["aria-describedby"] ?? field?.describedBy}
        aria-invalid={field ? field.invalid : props["aria-invalid"]}
        className={cn(controlClassName, "appearance-none pr-10", className)}
      >
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-muted" />
    </span>
  );
}
