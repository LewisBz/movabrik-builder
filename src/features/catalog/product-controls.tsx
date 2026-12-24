"use client";

import { useId, useState, type ReactNode } from "react";
import { Button, Checkbox, Dialog, EmptyState, Field, InfoIcon, Input, Notice, Select, useDisclosure } from "@/components/ui";
import { describeError } from "@/config/errors";
import type { GatewayError } from "@/contract";
import { formatPercent } from "@/features/profit/profit-summary";
import { SORTS, type CatalogueSummary, type ListQuery, type SortKey } from "./product-list";

const SORT_LABELS: Record<SortKey, string> = {
  name: "Name, A to Z",
  "name-desc": "Name, Z to A",
  price: "Price, low to high",
  "price-desc": "Price, high to low",
  profit: "Profit, low to high",
  "profit-desc": "Profit, high to low",
  margin: "Margin, low to high",
  "margin-desc": "Margin, high to low",
};

// One line: the figures that matter, and help for what they mean.
export function ProductSummary({
  summary,
  attentionOnly,
  onToggleAttention,
  published,
}: {
  readonly summary: CatalogueSummary;
  readonly attentionOnly: boolean;
  readonly onToggleAttention: () => void;
  readonly published: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 max-md:border-y max-md:border-border max-md:py-2 md:justify-start md:gap-8">
      <dl className="flex min-w-0 flex-wrap gap-x-5 gap-y-1 sm:gap-x-10">
        <Figure label="Products">{summary.count}</Figure>
        <Figure label="Average margin" short="Avg. margin">
          {summary.averageMargin === null ? "–" : formatPercent(summary.averageMargin)}
        </Figure>
        <Figure label="Need attention">
          {summary.attention === 0 && !attentionOnly ? (
            "0"
          ) : (
            <button
              type="button"
              aria-pressed={attentionOnly}
              onClick={onToggleAttention}
              className="-my-2 inline-flex min-h-11 items-center gap-2 rounded-control text-warning-text"
            >
              {summary.attention}
              <span className="font-sans text-sm font-medium text-fg underline underline-offset-4">{attentionOnly ? "Show all" : "Show"}</span>
            </button>
          )}
        </Figure>
      </dl>
      <Help published={published} />
    </div>
  );
}

function Figure({ label, short, children }: { readonly label: string; readonly short?: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-fg-muted">
        {short ? (
          <>
            <span className="sm:hidden">{short}</span>
            <span className="max-sm:hidden">{label}</span>
          </>
        ) : (
          label
        )}
      </dt>
      <dd className="font-display text-lg font-semibold tabular-nums text-fg">{children}</dd>
    </div>
  );
}

function Help({ published }: { readonly published: boolean }) {
  const { open, setOpen, root, trigger } = useDisclosure();
  const panelId = useId();
  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-label="About prices and margin"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-9 items-center justify-center rounded-control text-fg-muted pressable hover:bg-surface-sunken hover:text-fg pointer-coarse:size-11"
      >
        <InfoIcon aria-hidden="true" className="size-5" />
      </button>
      {open ? (
        <div id={panelId} className="absolute right-0 z-20 mt-2 flex w-72 origin-top-right flex-col gap-3 rounded-card panel-in border border-border bg-surface p-4 text-sm text-fg-muted shadow-float">
          <p>Margin is the part of each price you keep after the supplier cost: (price − cost) ÷ price.</p>
          <p>Average margin is the total profit divided by the total price of the priced products.</p>
          <p>Prices are not part of versions, so restoring a version keeps the current prices.</p>
          {published ? <p>Your store is published, so a new price shows on it as soon as it is saved.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export interface ProductFiltersProps {
  readonly narrow: boolean;
  readonly query: ListQuery;
  readonly categories: readonly string[];
  readonly shown: number;
  readonly total: number;
  readonly onSearchText: (text: string) => void;
  readonly onChange: (patch: Partial<ListQuery>) => void;
  readonly onClear: () => void;
}

export function ProductFilters(props: ProductFiltersProps) {
  const { narrow, query, shown, total, onSearchText, onClear } = props;
  const [sheetOpen, setSheetOpen] = useState(false);
  const active = query.q.trim() !== "" || query.category !== "" || query.attention;
  const chosen = (query.category !== "" ? 1 : 0) + (query.attention ? 1 : 0);

  const search = (
    <Input
      type="search"
      aria-label="Search"
      value={query.q}
      onChange={(event) => onSearchText(event.target.value)}
      placeholder="Search title or category"
      autoComplete="off"
      enterKeyHint="search"
    />
  );

  return (
    <div className="flex flex-col gap-2">
      {narrow ? (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">{search}</div>
          <Button variant="secondary" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className="text-sm">
            Filter and sort{chosen > 0 ? ` (${chosen})` : ""}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_12rem_13rem_auto] items-center gap-3">
          {search}
          <CategorySelect {...props} label="Category" />
          <SortSelect {...props} label="Sort by" />
          <AttentionCheckbox {...props} />
        </div>
      )}

      {/* The count is always announced; it takes room only while something is filtered out. */}
      <div className={active ? "flex flex-wrap items-center justify-between gap-3" : "sr-only"}>
        <p role="status" aria-live="polite" className="text-sm text-fg-muted">
          Showing {shown} of {total} {total === 1 ? "product" : "products"}
        </p>
        {active ? (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        ) : null}
      </div>

      {narrow ? (
        <Dialog
          open={sheetOpen}
          title="Filter and sort"
          onClose={() => setSheetOpen(false)}
          className="mb-0! max-w-full! w-full! rounded-b-none!"
          footer={
            <>
              {active ? (
                <Button variant="ghost" onClick={onClear}>
                  Clear filters
                </Button>
              ) : null}
              <Button onClick={() => setSheetOpen(false)}>
                Show {shown} {shown === 1 ? "product" : "products"}
              </Button>
            </>
          }
        >
          {sheetOpen ? (
            <>
              <Field label="Category">
                <CategorySelect {...props} />
              </Field>
              <Field label="Sort by">
                <SortSelect {...props} />
              </Field>
              <AttentionCheckbox {...props} />
            </>
          ) : null}
        </Dialog>
      ) : null}
    </div>
  );
}

function CategorySelect({ query, categories, onChange, label }: ProductFiltersProps & { readonly label?: string }) {
  return (
    <Select aria-label={label} value={query.category} onChange={(event) => onChange({ category: event.target.value })}>
      <option value="">All categories</option>
      {categories.map((category) => (
        <option key={category} value={category}>
          {category}
        </option>
      ))}
    </Select>
  );
}

function SortSelect({ query, onChange, label }: ProductFiltersProps & { readonly label?: string }) {
  return (
    <Select aria-label={label} value={query.sort} onChange={(event) => onChange({ sort: event.target.value as SortKey })}>
      {SORTS.map((sort) => (
        <option key={sort} value={sort}>
          {SORT_LABELS[sort]}
        </option>
      ))}
    </Select>
  );
}

function AttentionCheckbox({ query, onChange }: ProductFiltersProps) {
  return <Checkbox label="Needs attention" checked={query.attention} onChange={(event) => onChange({ attention: event.target.checked })} />;
}

export type ImportNotice = { readonly kind: "added"; readonly added: number } | { readonly kind: "none" } | { readonly kind: "failed"; readonly error: GatewayError };

export interface CatalogueImportProps {
  readonly pending: boolean;
  readonly notice: ImportNotice | null;
  readonly onImport: () => void;
  readonly variant?: "primary" | "secondary";
}

export function CatalogueImport(props: CatalogueImportProps) {
  return (
    <div className="flex w-full flex-col gap-3">
      <ImportButton {...props} />
      <ImportStatus {...props} />
    </div>
  );
}

export function ImportButton({ pending, onImport, variant = "secondary" }: CatalogueImportProps) {
  return (
    <Button variant={variant} loading={pending} onClick={onImport}>
      Import supplier catalogue
    </Button>
  );
}

// What the import is doing or did. Apart from the button, so that the header keeps its height.
export function ImportStatus({ pending, notice, onImport }: CatalogueImportProps) {
  return (
    <>
      {pending ? (
        <p role="status" className="text-sm text-fg-muted">
          Importing products. This can take a few seconds.
        </p>
      ) : null}
      {notice ? <ImportResult notice={notice} onRetry={onImport} /> : null}
    </>
  );
}

function ImportResult({ notice, onRetry }: { readonly notice: ImportNotice; readonly onRetry: () => void }): ReactNode {
  if (notice.kind === "added") {
    return (
      <Notice tone="success" title={`Added ${notice.added} ${notice.added === 1 ? "product" : "products"}`}>
        Each new product has a suggested price. Change any of them in the list.
      </Notice>
    );
  }
  if (notice.kind === "none") {
    return (
      <Notice tone="info" title="No new products">
        Your store already holds every product in the supplier catalogue.
      </Notice>
    );
  }
  const copy = describeError(notice.error);
  return (
    <Notice
      tone="danger"
      title="The supplier catalogue did not import"
      action={
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      {copy.action}
    </Notice>
  );
}

export function NoProducts({ children }: { readonly children: ReactNode }) {
  return <EmptyState title="No products in this store yet" text="Import the supplier catalogue to add products. Each one gets a suggested price." action={children} />;
}
