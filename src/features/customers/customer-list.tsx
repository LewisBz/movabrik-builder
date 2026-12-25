"use client";

import type { Currency, StoreCustomer } from "@/contract";
import { Badge, Money } from "@/components/ui";
import { formatOrderTime } from "@/features/orders/format";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { LOCALES } from "@/i18n/language";
import { CUSTOMER_LIST_COPY } from "./customers-copy";

export interface CustomerListProps {
  readonly customers: readonly StoreCustomer[];
  readonly currency: Currency;
  readonly narrow: boolean;
  readonly selectedId: string | null;
  // With the panel open the table shares the width with it. The phone is then read in the panel.
  readonly compact: boolean;
  readonly onOpen: (id: string) => void;
}

export function rowButtonId(id: string): string {
  return `customer-row-${id}`;
}

// Wide screens get a table. A phone gets one compact row per customer, so the figures fit at 320 pixels.
export function CustomerList({ customers, currency, narrow, selectedId, compact, onOpen }: CustomerListProps) {
  const language = useLanguage();
  const copy = useCopy(CUSTOMER_LIST_COPY);
  const locale = LOCALES[language];
  if (narrow) {
    return (
      <ul aria-label={copy.table} className="flex flex-col divide-y divide-border border-y border-border">
        {customers.map((customer) => (
          <li key={customer.id}>
            <button
              type="button"
              id={rowButtonId(customer.id)}
              aria-current={selectedId === customer.id ? "true" : undefined}
              onClick={() => onOpen(customer.id)}
              className="flex w-full min-w-0 flex-col gap-1 py-3 text-left hover:bg-surface-sunken aria-[current=true]:bg-surface-sunken"
            >
              <span className="flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 truncate text-sm font-medium text-fg">{customer.name}</span>
                {customer.orderCount > 1 ? <Badge tone="accent">{copy.returning}</Badge> : null}
              </span>
              <span className="flex min-w-0 items-center gap-2 text-xs text-fg-muted">
                <span className="min-w-0 truncate">{customer.city}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0 tabular-nums">{customer.phone}</span>
              </span>
              <span className="grid grid-cols-2 gap-2 pt-1 text-sm tabular-nums">
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs text-fg-muted">{copy.columns.orders}</span>
                  <span className="font-medium text-fg">{customer.orderCount}</span>
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs text-fg-muted">{copy.columns.total}</span>
                  <Money amount={customer.totalOrdered} currency={currency} locale={locale} className="block min-w-0 truncate font-medium text-fg" />
                </span>
              </span>
              <span className="min-w-0 truncate text-xs text-fg-muted">
                {copy.columns.last}: <time dateTime={customer.lastOrderAt}>{formatOrderTime(customer.lastOrderAt, language)}</time>
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <table aria-label={copy.table} className="w-full table-fixed border-separate border-spacing-0 text-left text-sm">
      <colgroup>
        <col />
        <col className={compact ? "hidden" : "w-40 max-lg:hidden"} />
        <col className="w-20" />
        <col className="w-32" />
        <col className="w-40" />
      </colgroup>
      <thead className="text-xs text-fg-muted">
        <tr>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 font-medium">
            {copy.columns.customer}
          </th>
          <th scope="col" hidden={compact} className="max-lg:hidden sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 font-medium">
            {copy.columns.phone}
          </th>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 text-right font-medium">
            {copy.columns.orders}
          </th>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 text-right font-medium">
            {copy.columns.total}
          </th>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 text-right font-medium">
            {copy.columns.last}
          </th>
        </tr>
      </thead>
      <tbody>
        {customers.map((customer) => (
          // The name is the control for the keyboard and for screen readers. The rest of the row is a larger target.
          <tr
            key={customer.id}
            aria-current={selectedId === customer.id ? "true" : undefined}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("button")) return;
              if (window.getSelection()?.toString()) return;
              onOpen(customer.id);
            }}
            className="cursor-pointer aria-[current=true]:bg-surface-sunken hover:bg-surface-sunken"
          >
            <td className="border-b border-border px-3 py-3 align-top">
              <button
                type="button"
                id={rowButtonId(customer.id)}
                onClick={() => onOpen(customer.id)}
                className="inline-flex min-h-6 max-w-full items-center gap-2 rounded-control text-left font-medium text-fg underline-offset-4 hover:underline"
              >
                <span className="min-w-0 truncate">{customer.name}</span>
                {customer.orderCount > 1 ? <Badge tone="accent">{copy.returning}</Badge> : null}
              </button>
              <span className="block truncate text-xs text-fg-muted">{customer.city}</span>
            </td>
            <td hidden={compact} className="max-lg:hidden border-b border-border px-3 py-3 align-top whitespace-nowrap text-fg-muted tabular-nums">
              {customer.phone}
            </td>
            <td className="border-b border-border px-3 py-3 text-right align-top tabular-nums">{customer.orderCount}</td>
            <td className="border-b border-border px-3 py-3 text-right align-top font-medium">
              <Money amount={customer.totalOrdered} currency={currency} locale={locale} />
            </td>
            <td className="border-b border-border px-3 py-3 text-right align-top">
              <time dateTime={customer.lastOrderAt} className="whitespace-nowrap text-fg-muted tabular-nums">
                {formatOrderTime(customer.lastOrderAt, language)}
              </time>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
