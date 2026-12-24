"use client";

import type { Currency, Order } from "@/contract";
import { Badge, Money } from "@/components/ui";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { LOCALES, type Language } from "@/i18n/language";
import { formatPercent } from "@/features/profit/profit-summary";
import { itemsSummary, orderMargin } from "./order-model";
import { ORDER_LIST_COPY } from "./order-list-copy";
import { formatOrderTime } from "./format";

export interface OrderListProps {
  readonly orders: readonly Order[];
  readonly currency: Currency;
  readonly narrow: boolean;
  readonly newIds: ReadonlySet<string>;
  readonly selectedId: string | null;
  // With the detail panel open the table shares the width with it. The date and the items are then read in the panel.
  readonly compact: boolean;
  readonly onOpen: (id: string) => void;
}

export function rowButtonId(id: string): string {
  return `order-row-${id}`;
}

// Wide screens get a table with one column per figure. A phone gets a compact row: the number and the customer on
// top, the items, then the total, profit and margin in one line, so the figures fit at 320 pixels.
export function OrderList({ orders, currency, narrow, newIds, selectedId, compact, onOpen }: OrderListProps) {
  const language = useLanguage();
  const copy = useCopy(ORDER_LIST_COPY);
  if (narrow) {
    return (
      <ul aria-label={copy.table} className="flex flex-col divide-y divide-border border-y border-border">
        {orders.map((order) => (
          <li key={order.id}>
            <button
              type="button"
              id={rowButtonId(order.id)}
              aria-current={selectedId === order.id ? "true" : undefined}
              onClick={() => onOpen(order.id)}
              className="flex w-full min-w-0 flex-col gap-1 py-3 text-left hover:bg-surface-sunken aria-[current=true]:bg-surface-sunken"
            >
              <span className="flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 truncate text-sm font-medium text-fg">{order.customer.name}</span>
                {newIds.has(order.id) ? <Badge tone="accent">{copy.new}</Badge> : null}
              </span>
              <span className="flex min-w-0 items-center gap-2 text-xs text-fg-muted">
                <span className="shrink-0 tabular-nums">{order.number}</span>
                <span aria-hidden="true">·</span>
                <span className="min-w-0 truncate">{formatOrderTime(order.createdAt, language)}</span>
              </span>
              <span className="min-w-0 truncate text-xs text-fg-muted">{itemsSummary(order.items, language)}</span>
              <span className="grid grid-cols-3 gap-2 pt-1 text-sm tabular-nums">
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs text-fg-muted">{copy.columns.total}</span>
                  <Money amount={order.total} currency={currency} locale={LOCALES[language]} className="font-medium text-fg" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs text-fg-muted">{copy.columns.profit}</span>
                  <ProfitValue amount={order.margin} currency={currency} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs text-fg-muted">{copy.columns.margin}</span>
                  <span className={marginClass(order.margin)}>{marginText(order, language)}</span>
                </span>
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
        <col className="w-44" />
        <col className={compact ? "hidden" : "w-40 max-lg:hidden"} />
        <col />
        <col className={compact ? "hidden" : "max-lg:hidden"} />
        <col className="w-28" />
        <col className="w-28" />
        <col className="w-20" />
      </colgroup>
      <thead className="text-xs text-fg-muted">
        <tr>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 font-medium">
            {copy.columns.order}
          </th>
          <th scope="col" hidden={compact} className="max-lg:hidden sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 font-medium">
            {copy.columns.date}
          </th>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 font-medium">
            {copy.columns.customer}
          </th>
          <th scope="col" hidden={compact} className="max-lg:hidden sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 font-medium">
            {copy.columns.items}
          </th>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 text-right font-medium">
            {copy.columns.total}
          </th>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 text-right font-medium">
            {copy.columns.profit}
          </th>
          <th scope="col" className="sticky top-0 border-b border-border-strong bg-canvas px-3 py-2 text-right font-medium">
            {copy.columns.margin}
          </th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          // The number is the control for the keyboard and for screen readers. The rest of the row is a larger target.
          <tr
            key={order.id}
            aria-current={selectedId === order.id ? "true" : undefined}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("button")) return;
              if (window.getSelection()?.toString()) return;
              onOpen(order.id);
            }}
            className="cursor-pointer aria-[current=true]:bg-surface-sunken hover:bg-surface-sunken"
          >
            <td className="border-b border-border px-3 py-3 align-top">
              <button
                type="button"
                id={rowButtonId(order.id)}
                onClick={() => onOpen(order.id)}
                className="inline-flex min-h-6 max-w-full items-center gap-2 whitespace-nowrap rounded-control text-left font-medium tabular-nums text-fg underline-offset-4 hover:underline"
              >
                <span>{order.number}</span>
                {newIds.has(order.id) ? <Badge tone="accent">{copy.new}</Badge> : null}
              </button>
              {/* Below the large screen there is no room for a date column, so the date sits under the number. */}
              <time dateTime={order.createdAt} className="block text-xs whitespace-nowrap text-fg-muted tabular-nums lg:hidden">
                {formatOrderTime(order.createdAt, language)}
              </time>
            </td>
            <td hidden={compact} className="max-lg:hidden border-b border-border px-3 py-3 align-top whitespace-nowrap text-fg-muted tabular-nums">
              <time dateTime={order.createdAt}>{formatOrderTime(order.createdAt, language)}</time>
            </td>
            <td className="border-b border-border px-3 py-3 align-top">
              <span className="block truncate" title={order.customer.name}>
                {order.customer.name}
              </span>
            </td>
            <td hidden={compact} className="max-lg:hidden border-b border-border px-3 py-3 align-top text-fg-muted">
              <span className="block truncate" title={itemsSummary(order.items, language)}>
                {itemsSummary(order.items, language)}
              </span>
            </td>
            <td className="border-b border-border px-3 py-3 text-right align-top font-medium">
              <Money amount={order.total} currency={currency} locale={LOCALES[language]} />
            </td>
            <td className="border-b border-border px-3 py-3 text-right align-top">
              <ProfitValue amount={order.margin} currency={currency} />
            </td>
            <td className="border-b border-border px-3 py-3 text-right align-top">
              <span className={marginClass(order.margin)}>{marginText(order, language)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Green is profit and red is loss.
export function ProfitValue({ amount, currency }: { readonly amount: number; readonly currency: Currency }) {
  const language = useLanguage();
  return <Money amount={amount} currency={currency} locale={LOCALES[language]} className={amount < 0 ? "text-danger-text" : "text-success-text"} />;
}

function marginClass(amount: number): string {
  return `tabular-nums ${amount < 0 ? "text-danger-text" : "text-success-text"}`;
}

function marginText(order: Order, language: Language): string {
  const ratio = orderMargin(order);
  return ratio === null ? "–" : formatPercent(ratio, language);
}
