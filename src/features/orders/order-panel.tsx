"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button, ButtonLink, IconButton, Money } from "@/components/ui";
import { CloseIcon } from "@/components/ui/icons";
import type { Order, Store, StorefrontGateway } from "@/contract";
import { useGatewayQuery } from "@/features/gateway/hooks";
import { buildMerchantMessage, buildWhatsappUrl } from "@/features/checkout/whatsapp-message";
import { copyAddress } from "@/features/versions/copy-address";
import { formatPercent } from "@/features/profit/profit-summary";
import { customerPhone } from "@/features/phone/customer-phone";
import { formatOrderTime } from "./format";
import { lineProfit, orderMargin } from "./order-model";
import { ProfitValue } from "./order-list";

export interface OrderPanelProps {
  readonly order: Order;
  readonly store: Store;
  readonly onClose: () => void;
}

export function OrderPanel({ order, store, onClose }: OrderPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [order.id]);

  const published = useGatewayQuery(`published-language:${store.slug}`, (client: StorefrontGateway) => client.getPublishedStore(store.slug));
  // The customer bought in the language of the published store. While it is not known, the chat opens empty: a
  // text in the wrong language is worse than none.
  const language = published.data?.snapshot.language;

  const phone = customerPhone(order.customer.phone, store.currency);
  const message =
    language === undefined
      ? ""
      : buildMerchantMessage({
          language,
          storeName: store.name,
          orderNumber: order.number,
          lines: order.items.map((item) => ({
            title: item.title,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.unitPrice * item.quantity,
          })),
          total: order.total,
          currency: store.currency,
          customer: order.customer,
        });
  const whatsapp = phone.ok ? buildWhatsappUrl(phone.digits, message) : null;
  const ratio = orderMargin(order);

  return (
    <aside
      aria-labelledby="order-panel-title"
      onKeyDown={keepFocusOnScreen}
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto overscroll-contain bg-canvas lg:sticky lg:top-4 lg:inset-auto lg:z-auto lg:max-h-[calc(100dvh-2rem)] lg:rounded-card lg:border lg:border-border lg:bg-surface"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-canvas px-4 py-3 lg:bg-surface lg:px-5">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="order-panel-title" ref={headingRef} tabIndex={-1} className="font-display text-2xl font-semibold text-fg outline-none">
            {order.number}
          </h2>
          <p className="text-sm text-fg-muted tabular-nums">{formatOrderTime(order.createdAt)} · <span>Cash on delivery</span></p>
        </div>
        <IconButton label="Close" icon={<CloseIcon />} variant="ghost" size="sm" onClick={onClose} />
      </header>

      <div className="flex flex-col gap-6 p-4 lg:p-5">
        <div className="flex flex-col gap-2">
          {whatsapp !== null ? (
            <ButtonLink href={whatsapp} target="_blank" rel="noopener noreferrer" variant="primary">
              Message on WhatsApp
            </ButtonLink>
          ) : null}
          {phone.ok ? null : (
            <p className="text-sm text-fg-muted">{phone.message} Copy the phone and message the customer yourself.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {phone.ok ? (
              <ButtonLink href={`tel:+${phone.digits}`} variant="secondary" size="sm">
                Call
              </ButtonLink>
            ) : null}
            <CopyButton label="Copy phone" text={order.customer.phone} />
            <CopyButton label="Copy address" text={`${order.customer.address}, ${order.customer.city}`} />
          </div>
        </div>

        <dl className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-y border-border py-3 text-sm">
          <div className="flex flex-col">
            <dt className="text-xs text-fg-muted">Total</dt>
            <dd className="font-display text-base font-semibold tabular-nums text-fg">
              <Money amount={order.total} currency={store.currency} />
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-fg-muted">Profit</dt>
            <dd className="font-display text-base font-semibold">
              <ProfitValue amount={order.margin} currency={store.currency} />
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-xs text-fg-muted">Margin</dt>
            <dd className={`font-display text-base font-semibold tabular-nums ${order.margin < 0 ? "text-danger-text" : "text-success-text"}`}>
              {ratio === null ? "–" : formatPercent(ratio)}
            </dd>
          </div>
        </dl>

        <section aria-labelledby="order-lines-title" className="flex flex-col gap-2">
          <h3 id="order-lines-title" className="text-sm font-medium text-fg">
            Items
          </h3>
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {order.items.map((item) => (
              <li key={item.productId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3 text-sm">
                <span className="min-w-0 break-words text-fg">
                  {item.quantity} x {item.title}
                </span>
                <Money amount={item.unitPrice * item.quantity} currency={store.currency} className="text-right font-medium text-fg" />
                <span className="text-xs text-fg-muted tabular-nums">
                  <Money amount={item.unitPrice} currency={store.currency} /> each, cost <Money amount={item.unitCost} currency={store.currency} />
                </span>
                <span className="text-right text-xs tabular-nums">
                  <span className="text-fg-muted">Profit </span>
                  <ProfitValue amount={lineProfit(item)} currency={store.currency} />
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-fg-muted">Costs and prices are the ones stored when the order was placed.</p>
        </section>

        <section aria-labelledby="order-customer-title" className="flex flex-col gap-3">
          <h3 id="order-customer-title" className="text-sm font-medium text-fg">
            Customer
          </h3>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-fg-muted">Name</dt>
            <dd className="min-w-0 break-words text-fg">{order.customer.name}</dd>
            <dt className="text-fg-muted">Phone</dt>
            <dd className="min-w-0 break-words text-fg tabular-nums">{order.customer.phone}</dd>
            <dt className="text-fg-muted">Address</dt>
            <dd className="min-w-0 break-words text-fg">{order.customer.address}</dd>
            <dt className="text-fg-muted">City</dt>
            <dd className="min-w-0 break-words text-fg">{order.customer.city}</dd>
            <dt className="text-fg-muted">Notes</dt>
            <dd className="min-w-0 break-words whitespace-pre-line text-fg">{order.customer.notes === "" ? "None" : order.customer.notes}</dd>
          </dl>
        </section>
      </div>
    </aside>
  );
}

// Below the large screen the panel covers the whole page, so Tab must not wander into what it hides.
function keepFocusOnScreen(event: KeyboardEvent<HTMLElement>) {
  const panel = event.currentTarget;
  if (event.key !== "Tab" || window.getComputedStyle(panel).position !== "fixed") return;
  const stops = [...panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
  const [first, last] = [stops[0], stops.at(-1)];
  const active = document.activeElement;
  // The heading takes the focus on opening and is not a tab stop, so going back from it wraps around too.
  const leaving = event.shiftKey ? active === first || !stops.includes(active as HTMLElement) : active === last;
  if (!leaving) return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
}

function CopyButton({ label, text }: { readonly label: string; readonly text: string }) {
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    const ok = await copyAddress(text);
    setResult(ok ? "copied" : "failed");
  }
  return (
    <span className={result === "idle" ? "inline-flex items-center" : "inline-flex items-center gap-2"}>
      <Button variant="secondary" size="sm" onClick={() => void copy()}>
        {label}
      </Button>
      <span role="status" className="text-xs text-fg-muted">
        {result === "copied" ? "Copied" : result === "failed" ? "Copy blocked. Select the text instead." : ""}
      </span>
    </span>
  );
}
