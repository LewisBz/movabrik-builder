"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button, ButtonLink, EmptyState, ErrorState, Input, Notice, Skeleton, cn } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { Order, Store } from "@/contract";
import { signInHref } from "@/features/auth/safe-next";
import { formatMinor, formatPercent } from "@/features/profit/profit-summary";
import { useCurrentStore } from "@/features/shell/current-store";
import { useNarrowScreen } from "@/features/catalog/use-narrow-screen";
import { OrderList, rowButtonId } from "./order-list";
import { OrderPanel } from "./order-panel";
import { formatUpdatedAt } from "./format";
import {
  PAGE_SIZE,
  PERIODS,
  inPeriod,
  newSince,
  pageOf,
  parsePeriod,
  searchOrders,
  sortNewestFirst,
  summarize,
  type Period,
} from "./order-model";
import { useLastVisit } from "./use-last-visit";
import { useOrdersFeed } from "./use-orders-feed";

const PERIOD_LABELS: Record<Period, string> = { today: "Today", "7d": "7 days", "30d": "30 days", all: "All" };

export function OrdersScreen() {
  const { store } = useCurrentStore();
  if (store === null) return null;
  return <OrdersWorkspace key={store.id} store={store} />;
}

interface Address {
  readonly period: Period;
  readonly order: string | null;
}

function readAddress(params: { get(name: string): string | null }): Address {
  return { period: parsePeriod(params.get("period")), order: params.get("order") || null };
}

function OrdersWorkspace({ store }: { readonly store: Store }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const feed = useOrdersFeed(store.id);
  const seenAt = useLastVisit(store.id);
  const narrow = useNarrowScreen();

  // The period and the open order live in the address, so they survive a reload and can be shared. The search text
  // does not: it can hold a customer's name or phone.
  const [address, setAddress] = useState<Address>(() => readAddress(searchParams));
  useEffect(() => {
    function onHistoryMove() {
      setAddress(readAddress(new URLSearchParams(window.location.search)));
    }
    window.addEventListener("popstate", onHistoryMove);
    return () => window.removeEventListener("popstate", onHistoryMove);
  }, []);

  const [query, setQuery] = useState("");
  const [pages, setPages] = useState(1);

  // The list on screen follows each read, except while the merchant is reading it: scrolled down, an order open or a
  // search typed. New orders then wait behind a notice, so nothing moves under their eyes. A list with nothing on it
  // never waits, and a refresh the merchant asks for shows everything.
  const all = feed.state.status === "ready" ? feed.state.orders : null;
  const [snapshot, setSnapshot] = useState<readonly Order[] | null>(null);
  const [wantAll, setWantAll] = useState(false);
  // The ids of the first read. An order with another id arrived while this page was open.
  const [firstIds, setFirstIds] = useState<ReadonlySet<string> | null>(null);
  const scrolled = useScrolled();

  const shown = useMemo(() => snapshot ?? all ?? [], [snapshot, all]);
  const shownIds = useMemo(() => new Set(shown.map((order) => order.id)), [shown]);
  const periodOrders = useMemo(() => {
    const now = new Date();
    return sortNewestFirst(shown).filter((order) => inPeriod(order, address.period, now));
  }, [shown, address.period]);
  const summary = useMemo(() => summarize(periodOrders), [periodOrders]);
  const matched = useMemo(() => searchOrders(periodOrders, query), [periodOrders, query]);
  const visible = pageOf(matched, pages);

  const reading = (scrolled || query !== "" || address.order !== null) && matched.length > 0;
  // Adjusted while rendering, as React documents for state that follows a prop: no effect, no extra paint.
  if (all !== null) {
    if (firstIds === null) setFirstIds(new Set(all.map((order) => order.id)));
    const asked = wantAll && !feed.refreshing;
    if (snapshot !== all && (snapshot === null || asked || !reading)) setSnapshot(all);
    if (asked) setWantAll(false);
  }

  const arrived = (order: Order) => firstIds !== null && !firstIds.has(order.id);
  const waiting = all === null ? [] : all.filter((order) => !shownIds.has(order.id));
  const arrivedCount = all === null ? 0 : all.filter(arrived).length;
  const newIds = new Set([...newSince(shown, seenAt), ...shown.filter(arrived)].map((order) => order.id));
  // New orders the chosen period or the search leaves out, whether they are already on the list or still waiting.
  const matchedIds = new Set(matched.map((order) => order.id));
  const now = new Date();
  const incoming = [...shown.filter((order) => arrived(order) && !matchedIds.has(order.id)), ...waiting];
  const outsidePeriod = incoming.filter((order) => !inPeriod(order, address.period, now));
  const outsideSearch = incoming.filter((order) => inPeriod(order, address.period, now) && searchOrders([order], query).length === 0);

  const selected = address.order === null || all === null ? null : (all.find((order) => order.id === address.order) ?? null);
  const selectedMissing = address.order !== null && all !== null && selected === null;

  function showNewOrders() {
    setSnapshot(all);
    if (outsidePeriod.length === 0 && outsideSearch.length === 0) return;
    setQuery("");
    setPages(1);
    if (outsidePeriod.length > 0) choosePeriod("all");
  }

  function addressFor(next: Address): string {
    const params = new URLSearchParams();
    if (next.period !== "all") params.set("period", next.period);
    if (next.order !== null) params.set("order", next.order);
    const text = params.toString();
    return text === "" ? pathname : `${pathname}?${text}`;
  }

  function choosePeriod(period: Period) {
    setAddress((current) => ({ ...current, period }));
    setPages(1);
    window.history.replaceState(window.history.state, "", addressFor({ period, order: address.order }));
  }

  // Opening the panel adds a history entry, so Back closes it. Moving to another order with the panel open keeps that
  // one entry. Closing without one replaces the address instead.
  function openOrder(id: string) {
    const open = address.order !== null;
    setAddress((current) => ({ ...current, order: id }));
    const url = addressFor({ period: address.period, order: id });
    if (open) window.history.replaceState(window.history.state, "", url);
    else window.history.pushState({ ordersPanel: true }, "", url);
  }

  const closeOrder = () => {
    const closing = address.order;
    if (window.history.state?.ordersPanel === true) {
      window.history.back();
    } else {
      setAddress((current) => ({ ...current, order: null }));
      window.history.replaceState(window.history.state, "", addressFor({ period: address.period, order: null }));
    }
    if (closing !== null) document.getElementById(rowButtonId(closing))?.focus();
  };

  useEffect(() => {
    if (selected === null && !selectedMissing) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeOrder();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const published = store.publishedRevId !== null;
  const status = feed.state.status;

  return (
    <section
      aria-labelledby="orders-title"
      className={cn("flex min-w-0 flex-col gap-4 md:gap-6", selected !== null && "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] lg:items-start lg:gap-6")}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <h1 id="orders-title" className="font-display text-3xl font-semibold text-fg">
            Orders
          </h1>
          {status === "ended" ? null : (
            <div className="flex items-center gap-3">
              {feed.state.status === "ready" ? (
                <span className="text-xs text-fg-muted tabular-nums">Updated {formatUpdatedAt(feed.state.updatedAt)}</span>
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                disabled={feed.refreshing}
                onClick={() => {
                  setWantAll(true);
                  feed.refresh();
                }}
              >
                {feed.refreshing ? "Refreshing" : "Refresh"}
              </Button>
            </div>
          )}
        </header>

        <NewOrders
          waiting={waiting.length}
          arrived={arrivedCount}
          outsidePeriod={outsidePeriod.length}
          outsideSearch={outsideSearch.length}
          onShow={showNewOrders}
        />

        {status === "ready" && feed.state.error !== undefined ? (
          <Notice
            tone="warning"
            title="The orders could not be refreshed"
            action={
              <Button size="sm" variant="secondary" onClick={feed.refresh}>
                Try again
              </Button>
            }
          >
            {describeError(feed.state.error).action} The list below was last updated at {formatUpdatedAt(feed.state.updatedAt)}.
          </Notice>
        ) : null}

        {status === "loading" ? <OrdersLoading /> : null}

        {status === "error" ? (
          <ErrorState title="The orders could not be loaded" text={describeError(feed.state.error).action} onRetry={feed.refresh} />
        ) : null}

        {status === "ended" ? (
          <EmptyState
            title="You are signed out"
            text="Sign in again to see your orders."
            action={
              <ButtonLink href={signInHref(pathname)} variant="primary">
                Sign in
              </ButtonLink>
            }
          />
        ) : null}

        {status === "ready" && shown.length === 0 ? (
          <EmptyState
            title="No orders yet"
            text="When a customer places an order on your public store, it appears here with their details and the amount to collect."
            action={
              <div className="flex flex-wrap gap-2">
                {published ? (
                  <ButtonLink href={`/s/${store.slug}`} variant="primary">
                    Open your public store
                  </ButtonLink>
                ) : (
                  <ButtonLink href={ROUTES.builder} variant="primary">
                    Publish your store
                  </ButtonLink>
                )}
                <ButtonLink href={ROUTES.products} variant="secondary">
                  Check your products
                </ButtonLink>
              </div>
            }
          />
        ) : null}

        {status === "ready" && shown.length > 0 ? (
          <>
            {/* On a phone the figures wrap instead of being cut: half an amount reads as another amount. */}
            <dl className="flex flex-wrap justify-between gap-x-4 gap-y-2 border-y border-border py-3 sm:grid sm:grid-cols-4 sm:gap-8">
              <Figure label="Orders">{summary.count}</Figure>
              <Figure label={`Sales, ${store.currency}`}>{formatMinor(summary.sales, store.currency)}</Figure>
              <Figure label={`Profit, ${store.currency}`}>
                <span className={summary.profit < 0 ? "text-danger-text" : "text-success-text"}>{formatMinor(summary.profit, store.currency)}</span>
              </Figure>
              <Figure label="Avg. margin">
                {summary.averageMargin === null ? "–" : formatPercent(summary.averageMargin)}
              </Figure>
            </dl>
            <p className="-mt-2 text-xs text-fg-muted md:-mt-4">Average margin is total profit divided by total sales.</p>

            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div role="group" aria-label="Period" className="flex flex-wrap gap-1">
                {PERIODS.map((period) => (
                  <Button
                    key={period}
                    variant={address.period === period ? "primary" : "secondary"}
                    size="sm"
                    aria-pressed={address.period === period}
                    onClick={() => choosePeriod(period)}
                  >
                    {PERIOD_LABELS[period]}
                  </Button>
                ))}
              </div>
              <div className="md:w-72">
                <Input
                  type="search"
                  aria-label="Search orders"
                  value={query}
                  placeholder="Search orders"
                  autoComplete="off"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPages(1);
                  }}
                />
              </div>
            </div>

            {matched.length === 0 ? (
              <EmptyState
                title="No orders match"
                text={
                  periodOrders.length === 0
                    ? "No order was placed in this period."
                    : "Try another number, name, phone or product, or clear the search."
                }
                action={
                  <div className="flex flex-wrap gap-2">
                    {query !== "" ? (
                      <Button variant="secondary" onClick={() => setQuery("")}>
                        Clear search
                      </Button>
                    ) : null}
                    {address.period !== "all" ? (
                      <Button variant="secondary" onClick={() => choosePeriod("all")}>
                        Show all periods
                      </Button>
                    ) : null}
                  </div>
                }
              />
            ) : (
              <div className="flex flex-col gap-3">
                <OrderList
                  orders={visible}
                  currency={store.currency}
                  narrow={narrow}
                  newIds={newIds}
                  selectedId={address.order}
                  compact={selected !== null}
                  onOpen={openOrder}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted">
                  <span className="tabular-nums">
                    Showing {visible.length} of {matched.length}
                  </span>
                  {visible.length < matched.length ? (
                    <Button variant="secondary" size="sm" onClick={() => setPages((count) => count + 1)}>
                      Show {Math.min(PAGE_SIZE, matched.length - visible.length)} more
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>

      {selected !== null ? <OrderPanel key={selected.id} order={selected} store={store} onClose={closeOrder} /> : null}
      {selectedMissing ? (
        <aside
          aria-labelledby="order-missing-title"
          className="fixed inset-0 z-40 flex flex-col gap-3 bg-canvas p-4 lg:sticky lg:top-4 lg:inset-auto lg:z-auto lg:rounded-card lg:border lg:border-border lg:bg-surface lg:p-5"
        >
          <h2 id="order-missing-title" className="font-display text-2xl font-semibold text-fg">
            Order not found
          </h2>
          <p className="text-sm text-fg-muted">This order is not in this store. Check the link, or go back to the list.</p>
          <div>
            <Button variant="secondary" onClick={closeOrder}>
              Back to orders
            </Button>
          </div>
        </aside>
      ) : null}
    </section>
  );
}

// A scroll of a few pixels is a touch of the trackpad, not reading.
const SCROLLED_AFTER = 16;

function subscribeScroll(onChange: () => void): () => void {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

function useScrolled(): boolean {
  return useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > SCROLLED_AFTER,
    () => false,
  );
}

function ordersCount(count: number): string {
  return count === 1 ? "1 new order" : `${count} new orders`;
}

// What the page says about orders that came in while it was open. The region is always there, so each change is
// announced. A notice shows only when there is something to do: show waiting orders, or widen the view.
function NewOrders({
  waiting,
  arrived,
  outsidePeriod,
  outsideSearch,
  onShow,
}: {
  readonly waiting: number;
  readonly arrived: number;
  readonly outsidePeriod: number;
  readonly outsideSearch: number;
  readonly onShow: () => void;
}) {
  const hidden = outsidePeriod + outsideSearch;
  const count = waiting > 0 ? waiting : hidden;
  const one = count === 1;
  const why =
    outsidePeriod > 0
      ? `${one ? "It was" : "Some were"} not placed in the period you chose.`
      : outsideSearch > 0
        ? `${one ? "It does" : "Some do"} not match your search.`
        : "The list stays still while you read it.";
  return (
    <div role="status" aria-live="polite" className={cn("empty:hidden", waiting > 0 && "sticky top-2 z-30 rounded-card shadow-float")}>
      {count > 0 ? (
        <Notice
          tone="info"
          title={ordersCount(count)}
          action={
            <Button size="sm" variant="secondary" onClick={onShow}>
              Show {one ? "it" : "them"}
            </Button>
          }
        >
          {why}
        </Notice>
      ) : arrived > 0 ? (
        <span className="sr-only">{ordersCount(arrived)}</span>
      ) : null}
    </div>
  );
}

function Figure({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="truncate text-xs text-fg-muted">{label}</dt>
      <dd className="min-w-0 truncate font-display text-base font-semibold tabular-nums text-fg sm:text-lg">{children}</dd>
    </div>
  );
}

function OrdersLoading() {
  return (
    <div role="status" aria-label="Loading orders" className="flex flex-col gap-3">
      <Skeleton className="h-16" />
      <Skeleton className="h-64" />
    </div>
  );
}
