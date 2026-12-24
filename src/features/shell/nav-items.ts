import { ROUTES } from "@/config/routes";

export interface NavItem {
  // Its text is in SHELL_COPY.nav.
  readonly name: "builder" | "products" | "orders";
  readonly href: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { name: "builder", href: ROUTES.builder },
  { name: "products", href: ROUTES.products },
  { name: "orders", href: ROUTES.orders },
];

// A link is current on its own path and on the paths below it.
export function isCurrentPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
