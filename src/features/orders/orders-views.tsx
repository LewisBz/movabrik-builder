"use client";

import Link from "next/link";
import { choiceClassName } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { useCopy } from "@/i18n/language-context";
import { ORDERS_VIEWS_COPY } from "./orders-views-copy";

export type OrdersView = "orders" | "customers";

// The two views of the orders area. Both screens show it, so the merchant moves between them in one step.
export function OrdersViews({ current }: { readonly current: OrdersView }) {
  const copy = useCopy(ORDERS_VIEWS_COPY);
  const views: readonly { readonly view: OrdersView; readonly href: string; readonly label: string }[] = [
    { view: "orders", href: ROUTES.orders, label: copy.orders },
    { view: "customers", href: ROUTES.customers, label: copy.customers },
  ];
  return (
    <nav aria-label={copy.label} className="flex flex-wrap gap-1">
      {views.map(({ view, href, label }) => (
        <Link key={view} href={href} aria-current={current === view ? "page" : undefined} className={choiceClassName(current === view)}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
