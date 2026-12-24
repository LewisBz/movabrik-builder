"use client";

import type { ComponentPropsWithRef, ReactNode } from "react";
import { buttonClassName, type ButtonSize, type ButtonVariant } from "./button-styles";

export type IconButtonProps = Omit<ComponentPropsWithRef<"button">, "children"> & {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      className={buttonClassName({ variant, size, iconOnly: true, className })}
    >
      {icon}
    </button>
  );
}
