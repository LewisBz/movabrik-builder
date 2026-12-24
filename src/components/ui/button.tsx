"use client";

import type { ComponentPropsWithRef, ReactNode } from "react";
import { buttonClassName, type ButtonSize, type ButtonVariant } from "./button-styles";
import { cn } from "./cn";
import { Spinner } from "./spinner";

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  // What the button says while it works. Its room is kept from the start, so the button never changes size.
  loadingLabel?: string;
  icon?: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel,
  icon,
  className,
  type = "button",
  disabled,
  onClick,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={buttonClassName({
        variant,
        size,
        className: cn(loading && "cursor-progress", className),
      })}
    >
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center gap-2">
          <Spinner {...(loadingLabel === undefined ? {} : { label: "" })} />
          {loadingLabel}
        </span>
      ) : null}
      <span className="grid justify-items-center">
        <span
          aria-hidden={(loading && loadingLabel !== undefined) || undefined}
          className={cn("col-start-1 row-start-1 inline-flex items-center gap-2", loading && "opacity-0")}
        >
          {icon}
          {children}
        </span>
        {loadingLabel === undefined || loading ? null : (
          <span aria-hidden="true" className="invisible col-start-1 row-start-1 inline-flex h-0 gap-2 overflow-hidden">
            <span className="w-5" />
            {loadingLabel}
          </span>
        )}
      </span>
    </button>
  );
}
