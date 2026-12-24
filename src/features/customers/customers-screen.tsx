"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button, ButtonLink, EmptyState, ErrorState, Input, Select, TableSkeleton, cn } from "@/components/ui";
import { describeError } from "@/config/errors";
import { ROUTES } from "@/config/routes";
import type { Store } from "@/contract";
import { signInHref } from "@/features/auth/safe-next";
import { useGatewayQuery } from "@/features/gateway/hooks";
import { useNarrowScreen } from "@/features/catalog/use-narrow-screen";
import { PAGE_SIZE, pageOf } from "@/features/orders/order-model";
import { OrdersViews } from "@/features/orders/orders-views";
import { formatMinor } from "@/features/profit/profit-summary";
import { useCurrentStore } from "@/features/shell/current-store";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { CUSTOMER_SORTS, parseSort, searchCustomers, sortCustomers, summarizeCustomers, type CustomerSort } from "./customer-model";
import { CustomerList, rowButtonId } from "./customer-list";
import { CustomerPanel } from "./customer-panel";
import { CUSTOMERS_COPY } from "./customers-copy";

export function CustomersScreen() {
  const { store } = useCurrentStore();
  if (store === null) return null;
  return <CustomersWorkspace key={store.id} store={store} />;
}

interface Address {
  readonly customer: string | null;
}

function readAddress(params: { get(name: string): string | null }): Address {
  return { customer: params.get("customer") || null };
}

function CustomersWorkspace({ store }: { readonly store: Store }) {
  const language = useLanguage();
  const copy = useCopy(CUSTOMERS_COPY);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const narrow = useNarrowScreen();
  const customersQuery = useGatewayQuery(`customers:${store.id}`, (client) => client.listCustomers(store.id));

  // The open customer lives in the address, so it survives a reload and can be shared. The search text and the sort do
  // not: a name or a phone typed there must never end up in the address.
  const [address, setAddress] = useState<Address>(() => readAddress(searchParams));
  useEffect(() => {
    function onHistoryMove() {
      setAddress(readAddress(new URLSearchParams(window.location.search)));
    }
    window.addEventListener("popstate", onHistoryMove);
    return () => window.removeEventListener("popstate", onHistoryMove);
  }, []);

  const [text, setText] = useState("");
  const [sort, setSort] = useState<CustomerSort>("latest");
  const [pages, setPages] = useState(1);

  // The data is set only by a successful read, so it is the list on screen whenever there is one.
  const all = customersQuery.data ?? null;
  const ordered = useMemo(() => (all === null ? [] : sortCustomers(all, sort)), [all, sort]);
  const matched = useMemo(() => searchCustomers(ordered, text), [ordered, text]);
  const visible = pageOf(matched, pages);
  const summary = useMemo(() => summarizeCustomers(all ?? []), [all]);

  const selected = address.customer === null || all === null ? null : (all.find((customer) => customer.id === address.customer) ?? null);
  const selectedMissing = address.customer !== null && all !== null && selected === null;

  function addressFor(customer: string | null): string {
    const params = new URLSearchParams();
    if (customer !== null) params.set("customer", customer);
    const query = params.toString();
    return query === "" ? pathname : `${pathname}?${query}`;
  }

  // Opening the panel adds a history entry, so Back closes it. Closing without one replaces the address instead.
  function openCustomer(id: string) {
    const open = address.customer !== null;
    setAddress({ customer: id });
    const url = addressFor(id);
    if (open) window.history.replaceState(window.history.state, "", url);
    else window.history.pushState({ customersPanel: true }, "", url);
  }

  const closeCustomer = () => {
    const closing = address.customer;
    if (window.history.state?.customersPanel === true) {
      window.history.back();
    } else {
      setAddress({ customer: null });
      window.history.replaceState(window.history.state, "", addressFor(null));
    }
    if (closing !== null) document.getElementById(rowButtonId(closing))?.focus();
  };

  useEffect(() => {
    if (selected === null && !selectedMissing) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeCustomer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const published = store.publishedRevId !== null;
  const error = customersQuery.error;
  const ended = error?.code === "UNAUTHENTICATED";

  return (
    <section
      aria-labelledby="customers-title"
      className={cn("flex min-w-0 flex-col gap-4 md:gap-6", selected !== null && "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] lg:items-start lg:gap-6")}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <h1 id="customers-title" className="font-display text-3xl font-semibold text-fg">
            {copy.title}
          </h1>
        </header>

        {ended ? null : <OrdersViews current="customers" />}

        {customersQuery.status === "loading" ? <TableSkeleton label={copy.loading} /> : null}

        {error !== undefined && !ended ? (
          <ErrorState title={copy.loadFailed} text={describeError(error, language).action} onRetry={customersQuery.retry} />
        ) : null}

        {ended ? (
          <EmptyState
            title={copy.signedOut}
            text={copy.signedOutText}
            action={
              <ButtonLink href={signInHref(pathname, language)} variant="primary">
                {copy.signIn}
              </ButtonLink>
            }
          />
        ) : null}

        {all !== null && all.length === 0 ? (
          <EmptyState
            title={copy.noCustomers}
            text={copy.noCustomersText}
            action={
              published ? (
                <ButtonLink href={`/s/${store.slug}`} variant="primary">
                  {copy.openStore}
                </ButtonLink>
              ) : (
                <ButtonLink href={ROUTES.builder} variant="primary">
                  {copy.publishStore}
                </ButtonLink>
              )
            }
          />
        ) : null}

        {all !== null && all.length > 0 ? (
          <>
            <dl className="flex flex-wrap justify-between gap-x-4 gap-y-2 border-y border-border py-3 sm:grid sm:grid-cols-3 sm:gap-8">
              <Figure label={copy.customersLabel}>{summary.count}</Figure>
              <Figure label={copy.returningLabel}>{summary.returning}</Figure>
              <Figure label={copy.totalLabel(store.currency)}>{formatMinor(summary.totalOrdered, store.currency, language)}</Figure>
            </dl>

            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="md:w-72">
                <Input
                  type="search"
                  aria-label={copy.search}
                  value={text}
                  placeholder={copy.search}
                  autoComplete="off"
                  onChange={(event) => {
                    setText(event.target.value);
                    setPages(1);
                  }}
                />
              </div>
              <div className="md:w-56">
                <Select aria-label={copy.sort} value={sort} onChange={(event) => setSort(parseSort(event.target.value))}>
                  {CUSTOMER_SORTS.map((option) => (
                    <option key={option} value={option}>
                      {copy.sorts[option]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {matched.length === 0 ? (
              <EmptyState
                title={copy.noMatch}
                text={copy.noMatchText}
                action={
                  text !== "" ? (
                    <Button variant="secondary" onClick={() => setText("")}>
                      {copy.clearSearch}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="flex flex-col gap-3">
                <CustomerList
                  customers={visible}
                  currency={store.currency}
                  narrow={narrow}
                  selectedId={address.customer}
                  compact={selected !== null}
                  onOpen={openCustomer}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted">
                  <span className="tabular-nums">{copy.showing(visible.length, matched.length)}</span>
                  {visible.length < matched.length ? (
                    <Button variant="secondary" size="sm" onClick={() => setPages((count) => count + 1)}>
                      {copy.showMore(Math.min(PAGE_SIZE, matched.length - visible.length))}
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>

      {selected !== null ? <CustomerPanel key={selected.id} customer={selected} store={store} onClose={closeCustomer} /> : null}
      {selectedMissing ? (
        <aside
          aria-labelledby="customer-missing-title"
          className="fixed inset-0 z-40 flex flex-col gap-3 bg-canvas p-4 lg:sticky lg:top-4 lg:inset-auto lg:z-auto lg:rounded-card lg:border lg:border-border lg:bg-surface lg:p-5"
        >
          <h2 id="customer-missing-title" className="font-display text-2xl font-semibold text-fg">
            {copy.notFound}
          </h2>
          <p className="text-sm text-fg-muted">{copy.notFoundText}</p>
          <div>
            <Button variant="secondary" onClick={closeCustomer}>
              {copy.backToCustomers}
            </Button>
          </div>
        </aside>
      ) : null}
    </section>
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
