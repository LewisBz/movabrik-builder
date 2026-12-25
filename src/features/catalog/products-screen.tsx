"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button, ConfirmDialog, EmptyState, ErrorState, Notice, PlusIcon, TableSkeleton, useToast } from "@/components/ui";
import type { Product, Store, StorefrontGateway } from "@/contract";
import { describeError } from "@/config/errors";
import { useCurrentStore } from "@/features/shell/current-store";
import { setLeaveGuard } from "@/features/shell/leave-guard";
import { useGatewayAction, useGatewayQuery } from "@/features/gateway/hooks";
import { useOutsideChanges } from "@/features/gateway/outside-changes";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { CatalogueImport, ImportButton, ImportStatus, NoProducts, ProductFilters, ProductSummary, type ImportNotice } from "./product-controls";
import { AddProductDialog, ProductPhotoDialog } from "./product-dialogs";
import { PRODUCT_DIALOGS_COPY } from "./product-dialogs-copy";
import { ProductTable } from "./product-table";
import { PRODUCTS_COPY } from "./products-copy";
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
  const language = useLanguage();
  const copy = useCopy(PRODUCTS_COPY);
  const dialogCopy = useCopy(PRODUCT_DIALOGS_COPY);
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

  const titleOf = (productId: string) => base.find((product) => product.id === productId)?.title ?? copy.aProduct;
  function reportSaved(product: Product) {
    const off = product.price === 0;
    const where = published ? copy.publishedStore : copy.store;
    toast.show({
      tone: "success",
      title: off ? copy.priceRemoved : copy.priceSaved,
      description: off ? copy.offSale(product.title) : copy.hasPrice(product.title, where),
    });
  }
  function reportFailed(outcome: SaveOutcome) {
    if (outcome.ok) return;
    toast.show({
      tone: "danger",
      title: copy.priceNotSaved(titleOf(outcome.productId)),
      description: describeError(outcome.error, language).action,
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

  // What opens over the list: the form of a new product, or the photo of the one with this id. It stays mounted
  // after closing, so the focus goes back to where it was, and each opening has its own number.
  const [dialog, setDialog] = useState<{ readonly number: number; readonly open: boolean; readonly productId: string | null } | null>(null);
  const pictured = dialog && dialog.productId !== null ? base.find((product) => product.id === dialog.productId) : undefined;
  const openDialog = (productId: string | null) => setDialog((last) => ({ number: (last?.number ?? 0) + 1, open: true, productId }));
  const closeDialog = () => setDialog((last) => last && { ...last, open: false });
  function finish(title: string, description: string) {
    closeDialog();
    query.retry();
    toast.show({ tone: "success", title, description });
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
        <TableSkeleton label={copy.loading} picture />
      </section>
    );
  }

  if (query.status === "error" && kept === undefined) {
    return (
      <section aria-labelledby="products-title" className="flex flex-col gap-6">
        <PageTitle />
        <ErrorState title={copy.loadFailed} text={copy.checkConnection} onRetry={query.retry} />
      </section>
    );
  }

  const importProps = { pending: importer.pending, notice: importNotice, onImport: runImport };

  const addButton = (
    <Button icon={<PlusIcon />} onClick={() => openDialog(null)}>
      {dialogCopy.add}
    </Button>
  );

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
          <div className="ml-auto flex flex-wrap gap-2">
            <ImportButton {...importProps} />
            {addButton}
          </div>
        ) : null}
      </div>
      {rows.length > 0 && !narrow ? <ImportStatus {...importProps} /> : null}
      {query.error !== undefined ? (
        <Notice
          tone="warning"
          title={copy.refreshFailed}
          action={
            <Button size="sm" variant="secondary" onClick={query.retry}>
              {copy.tryAgain}
            </Button>
          }
        >
          {describeError(query.error, language).action}
        </Notice>
      ) : null}

      {rows.length === 0 ? (
        <NoProducts>
          <div className="flex flex-col items-center gap-3">
            {addButton}
            <CatalogueImport {...importProps} />
          </div>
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
              title={copy.noMatch}
              text={copy.noMatchText}
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  {copy.clearFilters}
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
              onChangePhoto={openDialog}
            />
          )}

          {narrow ? (
            <div className="flex flex-col gap-3">
              {addButton}
              <CatalogueImport {...importProps} />
            </div>
          ) : null}
        </>
      )}

      {dialog?.productId === null ? (
        <AddProductDialog
          key={dialog.number}
          open={dialog.open}
          store={store}
          categories={categories}
          onClose={closeDialog}
          onAdded={(product) => finish(dialogCopy.added, dialogCopy.addedText(product.title))}
        />
      ) : null}
      {dialog && pictured ? (
        <ProductPhotoDialog
          key={dialog.number}
          open={dialog.open}
          storeId={store.id}
          product={pictured}
          onClose={closeDialog}
          onSaved={(product) => finish(dialogCopy.photoSaved, dialogCopy.photoSavedText(product.title))}
        />
      ) : null}

      <ConfirmDialog
        open={leaving !== null}
        title={copy.leaveTitle}
        description={copy.leaveText}
        confirmLabel={copy.signOutAnyway}
        cancelLabel={copy.wait}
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
  const copy = useCopy(PRODUCTS_COPY);
  return (
    <h1 id="products-title" className="font-display text-3xl font-semibold text-fg">
      {copy.title}
    </h1>
  );
}
