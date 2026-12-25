"use client";

import { useId, useState, type ReactNode } from "react";
import { Button, Checkbox, Dialog, EmptyState, Field, InfoIcon, Input, Notice, Select, useDisclosure } from "@/components/ui";
import { describeError } from "@/config/errors";
import type { GatewayError } from "@/contract";
import { formatPercent } from "@/features/profit/profit-summary";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { SORTS, type CatalogueSummary, type ListQuery, type SortKey } from "./product-list";
import { PRODUCT_CONTROLS_COPY } from "./product-controls-copy";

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
  const language = useLanguage();
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 max-md:border-y max-md:border-border max-md:py-2 md:justify-start md:gap-8">
      <dl className="flex min-w-0 flex-wrap gap-x-5 gap-y-1 sm:gap-x-10">
        <Figure label={copy.products}>{summary.count}</Figure>
        <Figure label={copy.averageMargin} short={copy.averageMarginShort}>
          {summary.averageMargin === null ? "–" : formatPercent(summary.averageMargin, language)}
        </Figure>
        <Figure label={copy.needAttention}>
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
              <span className="font-sans text-sm font-medium text-fg underline underline-offset-4">{attentionOnly ? copy.showAll : copy.show}</span>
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
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  const { open, setOpen, root, trigger } = useDisclosure();
  const panelId = useId();
  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-label={copy.helpLabel}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-9 items-center justify-center rounded-control text-fg-muted pressable hover:bg-surface-sunken hover:text-fg pointer-coarse:size-11"
      >
        <InfoIcon aria-hidden="true" className="size-5" />
      </button>
      {open ? (
        <div id={panelId} className="absolute right-0 z-20 mt-2 flex w-72 origin-top-right flex-col gap-3 rounded-card panel-in border border-border bg-surface p-4 text-sm text-fg-muted shadow-float">
          <p>{copy.helpMargin}</p>
          <p>{copy.helpAverage}</p>
          <p>{copy.helpVersions}</p>
          {published ? <p>{copy.helpPublished}</p> : null}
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
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  const [sheetOpen, setSheetOpen] = useState(false);
  const active = query.q.trim() !== "" || query.category !== "" || query.attention;
  const chosen = (query.category !== "" ? 1 : 0) + (query.attention ? 1 : 0);

  const search = (
    <Input
      type="search"
      aria-label={copy.search}
      value={query.q}
      onChange={(event) => onSearchText(event.target.value)}
      placeholder={copy.searchPlaceholder}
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
            {copy.filterAndSort}
            {chosen > 0 ? copy.chosen(chosen) : ""}
          </Button>
        </div>
      ) : (
        // The search takes a row of its own until all four fit with their whole words, which are longer in Spanish.
        <div className="grid grid-cols-[minmax(0,4fr)_minmax(0,5fr)_auto] items-center gap-3 lg:grid-cols-[minmax(0,1fr)_14rem_17.5rem_auto]">
          <div className="max-lg:col-span-3">{search}</div>
          <CategorySelect {...props} label={copy.category} />
          <SortSelect {...props} label={copy.sortBy} />
          <AttentionCheckbox {...props} />
        </div>
      )}

      {/* The count is always announced; it takes room only while something is filtered out. */}
      <div className={active ? "flex flex-wrap items-center justify-between gap-3" : "sr-only"}>
        <p role="status" aria-live="polite" className="text-sm text-fg-muted">
          {copy.showing(shown, total)}
        </p>
        {active ? (
          <Button variant="ghost" size="sm" onClick={onClear}>
            {copy.clearFilters}
          </Button>
        ) : null}
      </div>

      {narrow ? (
        <Dialog
          open={sheetOpen}
          title={copy.filterAndSort}
          onClose={() => setSheetOpen(false)}
          className="mb-0! max-w-full! w-full! rounded-b-none!"
          footer={
            <>
              {active ? (
                <Button variant="ghost" onClick={onClear}>
                  {copy.clearFilters}
                </Button>
              ) : null}
              <Button onClick={() => setSheetOpen(false)}>{copy.showCount(shown)}</Button>
            </>
          }
        >
          {sheetOpen ? (
            <>
              <Field label={copy.category}>
                <CategorySelect {...props} />
              </Field>
              <Field label={copy.sortBy}>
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
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  return (
    <Select aria-label={label} value={query.category} onChange={(event) => onChange({ category: event.target.value })}>
      <option value="">{copy.allCategories}</option>
      {categories.map((category) => (
        <option key={category} value={category}>
          {category}
        </option>
      ))}
    </Select>
  );
}

function SortSelect({ query, onChange, label }: ProductFiltersProps & { readonly label?: string }) {
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  return (
    <Select aria-label={label} value={query.sort} onChange={(event) => onChange({ sort: event.target.value as SortKey })}>
      {SORTS.map((sort) => (
        <option key={sort} value={sort}>
          {copy.sortLabels[sort]}
        </option>
      ))}
    </Select>
  );
}

function AttentionCheckbox({ query, onChange }: ProductFiltersProps) {
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  return <Checkbox label={copy.needsAttention} checked={query.attention} onChange={(event) => onChange({ attention: event.target.checked })} />;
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
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  return (
    <Button variant={variant} loading={pending} onClick={onImport}>
      {copy.importButton}
    </Button>
  );
}

// What the import is doing or did. Apart from the button, so that the header keeps its height.
export function ImportStatus({ pending, notice, onImport }: CatalogueImportProps) {
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  return (
    <>
      {pending ? (
        <p role="status" className="text-sm text-fg-muted">
          {copy.importing}
        </p>
      ) : null}
      {notice ? <ImportResult notice={notice} onRetry={onImport} /> : null}
    </>
  );
}

function ImportResult({ notice, onRetry }: { readonly notice: ImportNotice; readonly onRetry: () => void }): ReactNode {
  const language = useLanguage();
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  if (notice.kind === "added") {
    return (
      <Notice tone="success" title={copy.added(notice.added)}>
        {copy.addedText}
      </Notice>
    );
  }
  if (notice.kind === "none") {
    return (
      <Notice tone="info" title={copy.noNew}>
        {copy.noNewText}
      </Notice>
    );
  }
  return (
    <Notice
      tone="danger"
      title={copy.importFailed}
      action={
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {copy.tryAgain}
        </Button>
      }
    >
      {describeError(notice.error, language).action}
    </Notice>
  );
}

export function NoProducts({ children }: { readonly children: ReactNode }) {
  const copy = useCopy(PRODUCT_CONTROLS_COPY);
  return <EmptyState title={copy.noProducts} text={copy.noProductsText} action={children} />;
}
