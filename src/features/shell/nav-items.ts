import { ROUTES } from "@/config/routes";

export interface NavItem {
  readonly label: string;
  readonly href: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Builder", href: ROUTES.builder },
  { label: "Products", href: ROUTES.products },
  { label: "Orders", href: ROUTES.orders },
];

// A link is current on its own path and on the paths below it.
export function isCurrentPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
