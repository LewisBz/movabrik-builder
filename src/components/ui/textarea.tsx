"use client";

import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";
import { controlClassName } from "./form-control";
import { useFieldControl } from "./field";

export type TextareaProps = ComponentPropsWithRef<"textarea">;

export function Textarea({ className, value, defaultValue, onChange, id, ref, ...props }: TextareaProps) {
  const field = useFieldControl(value, defaultValue);
  return (
    <textarea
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
      className={cn(controlClassName, "min-h-24 py-2 leading-6", className)}
    />
  );
}
