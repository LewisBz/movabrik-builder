"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button, ConfirmDialog, EmptyState, ErrorState, Notice, Skeleton, useToast } from "@/components/ui";
import type { Product, Store, StorefrontGateway } from "@/contract";
import { describeError } from "@/config/errors";
import { useCurrentStore } from "@/features/shell/current-store";
import { setLeaveGuard } from "@/features/shell/leave-guard";
import { useGatewayAction, useGatewayQuery } from "@/features/gateway/hooks";
import { useOutsideChanges } from "@/features/gateway/outside-changes";
import { CatalogueImport, ImportButton, ImportStatus, NoProducts, ProductFilters, ProductSummary, type ImportNotice } from "./product-controls";
import { ProductTable } from "./product-table";
import {
  categoriesOf,
  listQueryParams,
  listView,
  parseListQuery,
  summarize,
  toRows,
  type ListQuery,
} from "./product-list";
import { useNarrowScreen } from "./use-narrow-screen";
import { usePriceSaves } from "./use-price-saves";
import type { SaveOutcome } from "./price-save-store";

const NO_PRODUCTS: readonly Product[] = [];

export function ProductsScreen() {
  const { store } = useCurrentStore();
  if (store === null) return null;
  return <ProductsWorkspace key={store.id} store={store} />;
}

function ProductsWorkspace({ store }: { readonly store: Store }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const query = useGatewayQuery(`products:${store.id}`, (client: StorefrontGateway) => client.listProducts(store.id));
  useOutsideChanges(query.retry);

  // The list state is held here and mirrored to the address. Changing the address does not re-render this page in
  // every Next.js version, so the controls read this state, and Back and Forward read the address again.
  const [current, setCurrent] = useState<ListQuery>(() => parseListQuery(searchParams));
  useEffect(() => {
    function onHistoryMove() {
      setCurrent(parseListQuery(new URLSearchParams(window.location.search)));
    }
    window.addEventListener("popstate", onHistoryMove);
    return () => window.removeEventListener("popstate", onHistoryMove);
  }, []);

  // A later read that fails, as one does over a poor connection, leaves the list the merchant was working on.
  const [kept, setKept] = useState(query.data);
  if (query.data !== undefined && query.data !== kept) setKept(query.data);
  const base = query.data ?? kept ?? NO_PRODUCTS;
  const published = store.publishedRevId !== null;

  const titleOf = (productId: string) => base.find((product) => product.id === productId)?.title ?? "A product";
  function reportSaved(product: Product) {
    const off = product.price === 0;
    const where = published ? "your published store" : "your store";
    toast.show({
      tone: "success",
      title: off ? "Price removed" : "Price saved",
      description: off ? `${product.title} is off sale until you set a price.` : `${product.title} has its new price in ${where}.`,
    });
  }
  function reportFailed(outcome: SaveOutcome) {
    if (outcome.ok) return;
    toast.show({
      tone: "danger",
      title: `Price not saved: ${titleOf(outcome.productId)}`,
      description: describeError(outcome.error).action,
    });
  }

  // A failure shows in its row. It is also told apart when the filters hide that row.
  const visible = useRef<ReadonlySet<string>>(new Set());
  const saves = usePriceSaves(
    store.id,
    (product) => {
      query.retry();
      reportSaved(product);
    },
    (outcome) => {
      if (!visible.current.has(outcome.productId)) reportFailed(outcome);
    },
  );
  // Told when the merchant has left this screen before the write ended.
  function reportAway(outcome: SaveOutcome) {
    if (outcome.ok) reportSaved(outcome.product);
    else reportFailed(outcome);
  }
  const { forgetAccepted, shownPrice } = saves;
  // The accepted prices are only needed until a read holds them.
  useEffect(() => {
    if (query.data !== undefined) forgetAccepted();
  }, [query.data, forgetAccepted]);

  const rows = useMemo(
    () =>
      toRows(
        base.map((product) => ({
          id: product.id,
          title: product.title,
          category: product.category,
          cost: product.cost,
          price: shownPrice(product),
          assetId: product.assetId,
        })),
      ),
    [base, shownPrice],
  );
  const savingCount = saves.savingCount;
  // Signing out ends the session that a write in flight needs, so the merchant is asked first. Closing or
  // reloading the page is covered by the save store, which outlives this screen.
  const [leaving, setLeaving] = useState<{ readonly proceed: () => void } | null>(null);
  useEffect(() => {
    if (savingCount === 0) return;
    return setLeaveGuard((proceed) => {
      setLeaving({ proceed });
      return true;
    });
  }, [savingCount]);

  const narrow = useNarrowScreen();
  const categories = useMemo(() => categoriesOf(rows), [rows]);
  // An address can name a category no product has; it then filters nothing.
  const shownQuery = current.category === "" || categories.includes(current.category) ? current : { ...current, category: "" };
  const view = listView(rows, shownQuery);
  useEffect(() => {
    visible.current = new Set(view.map((row) => row.id));
  });
  const summary = useMemo(() => summarize(rows), [rows]);

  const importer = useGatewayAction((client: StorefrontGateway, storeId: string) => client.importCatalog(storeId));
  const [importNotice, setImportNotice] = useState<ImportNotice | null>(null);
  function runImport() {
    const before = base.length;
    void importer.run(store.id).then((result) => {
      if (result.ok) {
        const added = result.data.length - before;
        setImportNotice(added > 0 ? { kind: "added", added } : { kind: "none" });
        query.retry();
        return;
      }
      setImportNotice({ kind: "failed", error: result.error });
    });
  }

  function addressFor(next: ListQuery): string {
    const params = listQueryParams(next);
    const text = params.toString();
    return text === "" ? pathname : `${pathname}?${text}`;
  }

  // Each filter adds a history entry, so Back returns to the filters before it.
  function changeFilters(patch: Partial<ListQuery>) {
    const next = { ...current, ...patch };
    setCurrent(next);
    window.history.pushState(window.history.state, "", addressFor(next));
  }

  // Typing replaces the entry instead of adding one, so the address keeps up without filling the history.
  function onSearchText(text: string) {
    const next = { ...current, q: text };
    setCurrent(next);
    window.history.replaceState(window.history.state, "", addressFor(next));
  }

  function clearFilters() {
    const next = { ...current, q: "", category: "", attention: false };
    setCurrent(next);
    window.history.pushState(window.history.state, "", pathname);
  }

  if (query.status === "loading") {
    return (
      <section aria-labelledby="products-title" className="flex flex-col gap-6">
        <PageTitle />
        <div role="status" aria-label="Loading products" className="flex flex-col gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
        </div>
      </section>
    );
  }

  if (query.status === "error" && kept === undefined) {
    return (
      <section aria-labelledby="products-title" className="flex flex-col gap-6">
        <PageTitle />
        <ErrorState title="The products could not be loaded" text="Check your connection, then try again." onRetry={query.retry} />
      </section>
    );
  }

  const importProps = { pending: importer.pending, notice: importNotice, onImport: runImport };

  return (
    <section aria-labelledby="products-title" className="flex flex-col gap-3 max-sm:-mt-4 md:gap-4">
      {/* On a wide screen the title, the figures and the import share one line, so the list starts high. */}
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:gap-x-10">
        <PageTitle />
        {rows.length > 0 ? (
          <ProductSummary
            summary={summary}
            attentionOnly={current.attention}
            onToggleAttention={() => changeFilters({ attention: !current.attention })}
            published={published}
          />
        ) : null}
        {rows.length > 0 && !narrow ? (
          <div className="ml-auto">
            <ImportButton {...importProps} />
          </div>
        ) : null}
      </div>
      {rows.length > 0 && !narrow ? <ImportStatus {...importProps} /> : null}
      {query.error !== undefined ? (
        <Notice
          tone="warning"
          title="The products could not be refreshed"
          action={
            <Button size="sm" variant="secondary" onClick={query.retry}>
              Try again
            </Button>
          }
        >
          {describeError(query.error).action}
        </Notice>
      ) : null}

      {rows.length === 0 ? (
        <NoProducts>
          <CatalogueImport {...importProps} variant="primary" />
        </NoProducts>
      ) : (
        <>
          <ProductFilters
            narrow={narrow}
            query={shownQuery}
            categories={categories}
            shown={view.length}
            total={rows.length}
            onSearchText={onSearchText}
            onChange={changeFilters}
            onClear={clearFilters}
          />

          {view.length === 0 ? (
            <EmptyState
              headingLevel={2}
              title="No products match these filters"
              text="Try another search or category, or clear the filters to see every product."
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ProductTable
              rows={view}
              currency={store.currency}
              published={published}
              saveOf={saves.saveOf}
              onSave={(productId, price, text) => void saves.save(productId, price, text, reportAway)}
              onDismiss={saves.dismiss}
            />
          )}

          {narrow ? <CatalogueImport {...importProps} /> : null}
        </>
      )}

      <ConfirmDialog
        open={leaving !== null}
        title="A price is still saving"
        description="If you sign out now, the new price may not be saved."
        confirmLabel="Sign out anyway"
        cancelLabel="Wait"
        onCancel={() => setLeaving(null)}
        onConfirm={() => {
          setLeaving(null);
          leaving?.proceed();
        }}
      />
    </section>
  );
}

function PageTitle() {
  return (
    <h1 id="products-title" className="font-display text-2xl font-semibold text-fg md:text-3xl">
      Products
    </h1>
  );
}
