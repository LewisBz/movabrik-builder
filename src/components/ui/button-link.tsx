import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, ReactNode, Ref } from "react";
import { buttonClassName, type ButtonSize, type ButtonVariant } from "./button-styles";

export type ButtonLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: ReactNode;
    ref?: Ref<HTMLAnchorElement>;
  };

export function ButtonLink({
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
  ref,
  ...props
}: ButtonLinkProps) {
  return (
    <Link ref={ref} {...props} className={buttonClassName({ variant, size, className })}>
      {icon}
      {children}
    </Link>
  );
}
