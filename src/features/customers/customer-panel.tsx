"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Button, ButtonLink, IconButton, Money, Skeleton } from "@/components/ui";
import { UI_COPY } from "@/components/ui/copy";
import { CloseIcon } from "@/components/ui/icons";
import { ROUTES } from "@/config/routes";
import type { Store, StoreCustomer, StorefrontGateway } from "@/contract";
import { buildWhatsappUrl } from "@/features/checkout/whatsapp-message";
import { useGatewayQuery } from "@/features/gateway/hooks";
import { CopyButton } from "@/features/orders/copy-button";
import { formatOrderTime } from "@/features/orders/format";
import { keepFocusOnScreen } from "@/features/orders/keep-focus-on-screen";
import { customerPhone } from "@/features/phone/customer-phone";
import { LOCALES } from "@/i18n/language";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { ordersOf } from "./customer-model";
import { CUSTOMER_PANEL_COPY } from "./customers-copy";

export interface CustomerPanelProps {
  readonly customer: StoreCustomer;
  readonly store: Store;
  readonly onClose: () => void;
}

// One customer, opened from the list. Its figures come from the list; its orders are read on their own, so a slow or
// failed read never blocks the rest of the panel.
export function CustomerPanel({ customer, store, onClose }: CustomerPanelProps) {
  const appLanguage = useLanguage();
  const copy = useCopy(CUSTOMER_PANEL_COPY);
  const ui = useCopy(UI_COPY);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [customer.id]);

  const orders = useGatewayQuery(`orders-of-customers:${store.id}`, (client: StorefrontGateway) => client.listOrders(store.id));
  const history = orders.data === undefined ? [] : ordersOf(customer, orders.data, store.currency);

  const phone = customerPhone(customer.phone, store.currency, appLanguage);
  // The chat opens empty: the customer's language is not known here, and a text in the wrong one is worse than none.
  const whatsapp = phone.ok ? buildWhatsappUrl(phone.digits, "") : null;
  const locale = LOCALES[appLanguage];
  const average = Math.round(customer.totalOrdered / customer.orderCount);

  return (
    <aside
      aria-labelledby="customer-panel-title"
      onKeyDown={keepFocusOnScreen}
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto overscroll-contain bg-canvas lg:sticky lg:top-4 lg:inset-auto lg:z-auto lg:max-h-[calc(100dvh-2rem)] lg:rounded-card lg:border lg:border-border lg:bg-surface"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-canvas px-4 py-3 lg:bg-surface lg:px-5">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="customer-panel-title" ref={headingRef} tabIndex={-1} className="font-display text-2xl font-semibold break-words text-fg outline-none">
            {customer.name}
          </h2>
          <p className="text-sm text-fg-muted tabular-nums">{copy.lastOrder(formatOrderTime(customer.lastOrderAt, appLanguage))}</p>
        </div>
        <IconButton label={ui.close} icon={<CloseIcon />} variant="ghost" size="sm" onClick={onClose} />
      </header>

      <div className="flex flex-col gap-6 p-4 lg:p-5">
        <div className="flex flex-col gap-2">
          {whatsapp !== null ? (
            <ButtonLink href={whatsapp} target="_blank" rel="noopener noreferrer" variant="primary">
              {copy.whatsapp}
            </ButtonLink>
          ) : null}
          {phone.ok ? null : (
            <p className="text-sm text-fg-muted">
              {phone.message} {copy.copyNote}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {phone.ok ? (
              <ButtonLink href={`tel:+${phone.digits}`} variant="secondary" size="sm">
                {copy.call}
              </ButtonLink>
            ) : null}
            <CopyButton label={copy.copyPhone} text={customer.phone} />
            <CopyButton label={copy.copyAddress} text={`${customer.address}, ${customer.city}`} />
          </div>
        </div>

        <dl className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-y border-border py-3 text-sm">
          <div className="flex flex-col">
            <dt className="text-xs text-fg-muted">{copy.orders}</dt>
            <dd className="font-display text-base font-semibold tabular-nums text-fg">{customer.orderCount}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-fg-muted">{copy.totalOrdered}</dt>
            <dd className="font-display text-base font-semibold tabular-nums text-fg">
              <Money amount={customer.totalOrdered} currency={store.currency} locale={locale} />
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-fg-muted">{copy.average}</dt>
            <dd className="font-display text-base font-semibold tabular-nums text-fg">
              <Money amount={average} currency={store.currency} locale={locale} />
            </dd>
          </div>
        </dl>

        <section aria-labelledby="customer-orders-title" className="flex flex-col gap-2">
          <h3 id="customer-orders-title" className="text-sm font-medium text-fg">
            {copy.ordersTitle}
          </h3>
          {orders.status === "loading" ? (
            <div role="status" aria-label={copy.loadingOrders} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : null}
          {orders.status === "error" ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-fg-muted">{copy.ordersFailed}</p>
              <Button variant="secondary" size="sm" onClick={orders.retry}>
                {copy.tryAgain}
              </Button>
            </div>
          ) : null}
          {orders.status === "success" && history.length === 0 ? <p className="text-sm text-fg-muted">{copy.noOrders}</p> : null}
          {orders.status === "success" && history.length > 0 ? (
            <ul className="flex flex-col divide-y divide-border border-y border-border">
              {history.map((order) => (
                <li key={order.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3 text-sm">
                  <Link
                    href={`${ROUTES.orders}?order=${encodeURIComponent(order.id)}`}
                    className="flex min-h-6 min-w-0 items-center truncate font-medium text-fg underline underline-offset-4"
                  >
                    {order.number}
                  </Link>
                  <Money amount={order.total} currency={store.currency} locale={locale} className="text-right font-medium text-fg" />
                  <time dateTime={order.createdAt} className="text-xs text-fg-muted tabular-nums">
                    {formatOrderTime(order.createdAt, appLanguage)}
                  </time>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section aria-labelledby="customer-details-title" className="flex flex-col gap-3">
          <h3 id="customer-details-title" className="text-sm font-medium text-fg">
            {copy.details}
          </h3>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-fg-muted">{copy.name}</dt>
            <dd className="min-w-0 break-words text-fg">{customer.name}</dd>
            <dt className="text-fg-muted">{copy.phone}</dt>
            <dd className="min-w-0 break-words text-fg tabular-nums">{customer.phone}</dd>
            <dt className="text-fg-muted">{copy.address}</dt>
            <dd className="min-w-0 break-words text-fg">{customer.address}</dd>
            <dt className="text-fg-muted">{copy.city}</dt>
            <dd className="min-w-0 break-words text-fg">{customer.city}</dd>
          </dl>
          <p className="text-xs text-fg-muted">{copy.detailsNote}</p>
        </section>
      </div>
    </aside>
  );
}
