"use client";

import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";
import { controlClassName } from "./form-control";
import { useFieldControl } from "./field";

export type InputProps = ComponentPropsWithRef<"input">;

export function Input({ className, value, defaultValue, onChange, id, ref, ...props }: InputProps) {
  const field = useFieldControl(value, defaultValue);
  return (
    <input
      {...props}
      ref={ref}
      id={id ?? field?.id}
      value={value}
      defaultValue={defaultValue}
      required={props.required ?? field?.required}
      maxLength={props.maxLength ?? field?.maxLength}
      aria-describedby={props["aria-describedby"] ?? field?.describedBy}
      aria-invalid={field ? field.invalid : props["aria-invalid"]}
      onChange={(event) => {
        field?.setLength(event.target.value.length);
        onChange?.(event);
      }}
      className={cn(controlClassName, className)}
    />
  );
}
