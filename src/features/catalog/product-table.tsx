"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AssetImage } from "@/features/assets";
import { Badge, PencilIcon, type BadgeTone } from "@/components/ui";
import { marginRatio, profit, type Currency } from "@/contract";
import { parsePrice } from "@/features/profit/price-input";
import { formatMinor, formatPercent } from "@/features/profit/profit-summary";
import { productState, type ProductState } from "@/features/profit/product-state";
import { PriceEditor } from "./price-editor";
import type { ProductRow } from "./product-list";
import type { RowSave } from "./use-price-saves";

export interface ProductTableProps {
  readonly rows: readonly ProductRow[];
  readonly currency: Currency;
  readonly published: boolean;
  readonly saveOf: (productId: string) => RowSave | undefined;
  readonly onSave: (productId: string, price: number, text: string) => void;
  readonly onDismiss: (productId: string) => void;
}

// On a wide screen this is a table with fixed columns, so that opening an editor moves none of them. On a phone
// each row stacks into a grid: the product and its cost on top, then price, profit and margin in one line.
const ROW_LAYOUT =
  "grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.9fr)] gap-x-2 gap-y-2 py-3 " +
  "[grid-template-areas:'prod_prod_cost'_'price_profit_margin'] md:table-row md:[grid-template-areas:none] md:[&>*]:border-b md:[&>*]:border-border";

const HEAD_CELL = "sticky top-0 z-10 border-b border-border-strong bg-canvas px-3 py-2 font-medium";

export function ProductTable({ rows, currency, published, saveOf, onSave, onDismiss }: ProductTableProps) {
  return (
    <table aria-label="Products" className="block w-full md:table md:table-fixed md:border-separate md:border-spacing-0 md:text-left">
      <colgroup className="max-md:hidden">
        <col />
        <col className="w-28" />
        <col className="w-48" />
        <col className="w-32" />
        <col className="w-28" />
      </colgroup>
      <thead className="max-md:sr-only">
        <tr className="text-xs text-fg-muted">
          <th scope="col" className={HEAD_CELL}>
            Product
          </th>
          <th scope="col" className={`${HEAD_CELL} text-right`}>
            Cost
          </th>
          <th scope="col" className={`${HEAD_CELL} text-right`}>
            Price
          </th>
          <th scope="col" className={`${HEAD_CELL} text-right`}>
            Profit
          </th>
          <th scope="col" className={`${HEAD_CELL} text-right`}>
            Margin
          </th>
        </tr>
      </thead>
      <tbody className="block divide-y divide-border md:table-row-group">
        {rows.map((row) => (
          <ProductLine
            key={row.id}
            row={row}
            currency={currency}
            published={published}
            save={saveOf(row.id)}
            onSave={onSave}
            onDismiss={onDismiss}
          />
        ))}
      </tbody>
    </table>
  );
}

interface ProductLineProps {
  readonly row: ProductRow;
  readonly currency: Currency;
  readonly published: boolean;
  readonly save: RowSave | undefined;
  readonly onSave: (productId: string, price: number, text: string) => void;
  readonly onDismiss: (productId: string) => void;
}

// A product priced above its cost says nothing: only what needs attention is marked.
const STATE_COPY: Record<ProductState, { readonly label: string; readonly tone: BadgeTone } | null> = {
  healthy: null,
  loss: { label: "Sold at a loss", tone: "danger" },
  "at-cost": { label: "Sold at cost", tone: "warning" },
  unpriced: { label: "No price", tone: "neutral" },
};

// Every figure sits in a box of one height, centred in its cell, so the numbers of a row share a baseline.
const FIGURE = "flex min-h-10 items-center pointer-coarse:min-h-11 md:justify-end";
const FIGURE_CELL = "min-w-0 text-sm tabular-nums md:table-cell md:px-3 md:py-2 md:align-middle";
const PHONE_LABEL = "block text-xs text-fg-muted md:hidden";

function ProductLine({ row, currency, published, save, onSave, onDismiss }: ProductLineProps) {
  const [editing, setEditing] = useState(false);
  // The text the merchant typed. Null until then: the field shows the failed text, or follows the current price.
  const [typed, setTyped] = useState<string | null>(null);
  const display = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const returnFocus = useRef(false);
  const stripId = useId();
  const failed = save?.status === "failed";
  const open = editing || failed;
  const text = typed ?? save?.text ?? (row.price > 0 ? formatMinor(row.price, currency) : "");
  const parsed = parsePrice(text, currency);

  // Focus goes back to the price when the editor closes from the keyboard.
  useEffect(() => {
    if (!open && returnFocus.current) {
      returnFocus.current = false;
      display.current?.focus();
    }
  }, [open]);

  // A phone screen is short: the product being edited moves to the top, so its editor is in view.
  const line = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (editing && window.matchMedia?.("(max-width: 47.99rem)").matches) line.current?.scrollIntoView?.({ block: "start" });
  }, [editing]);

  function openEditor() {
    if (open) input.current?.focus();
    else setEditing(true);
  }

  function closeEditor() {
    setTyped(null);
    setEditing(false);
    if (failed) onDismiss(row.id);
    returnFocus.current = true;
  }

  function commit() {
    if (!parsed.ok) return;
    // An untouched field writes nothing: the price may have changed elsewhere since it was opened.
    if ((typed === null && !failed) || parsed.minor === row.price) {
      closeEditor();
      return;
    }
    setTyped(null);
    setEditing(false);
    returnFocus.current = true;
    onSave(row.id, parsed.minor, text);
  }

  // While the merchant types, the row follows the text, and says it is not saved.
  const previewing = open && typed !== null && parsed.ok && parsed.minor !== row.price;
  const price = previewing ? parsed.minor : row.price;
  const figures = price > 0 ? { profit: profit(price, row.cost), margin: marginRatio(price, row.cost) } : null;
  const status = STATE_COPY[productState(price, row.cost)];
  const priceText = price > 0 ? formatMinor(price, currency) : "Set price";
  const surface = open ? "md:[&>*]:bg-surface md:[&>*]:border-b-0!" : "";

  return (
    <>
      <tr ref={line} className={`${ROW_LAYOUT} ${surface} ${open ? "max-md:border-b-0!" : ""}`}>
        <th scope="row" className="min-w-0 text-left font-normal [grid-area:prod] md:table-cell md:px-3 md:py-2 md:align-middle">
          <span className="flex items-center gap-3">
            <span className="size-11 shrink-0">
              <AssetImage assetId={row.assetId} decorative sizes="44px" aspectRatio="1 / 1" className="rounded-control" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-fg [overflow-wrap:anywhere]">{row.title}</span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                <span className="[overflow-wrap:anywhere]">{row.category}</span>
                {status ? <Badge tone={status.tone}>{status.label}</Badge> : null}
                {previewing ? <span className="font-medium text-warning-text">Not saved yet</span> : null}
                {save?.status === "saving" ? (
                  <span role="status" className="font-medium text-fg">
                    Saving
                  </span>
                ) : null}
              </span>
            </span>
          </span>
        </th>
        <td className={`${FIGURE_CELL} text-fg-muted [grid-area:cost] max-md:text-right max-md:text-xs`}>
          <span className="md:hidden">Cost </span>
          <span className="md:flex md:min-h-10 md:items-center md:justify-end">{formatMinor(row.cost, currency)}</span>
        </td>
        <td className={`${FIGURE_CELL} [grid-area:price]`}>
          <span className={PHONE_LABEL}>Price</span>
          <span className={FIGURE}>
            <button
              ref={display}
              type="button"
              onClick={openEditor}
              aria-expanded={open}
              aria-controls={open ? stripId : undefined}
              aria-label={`${price > 0 ? `Price ${priceText}` : "No price"}. Edit price of ${row.title}`}
              className={`inline-flex min-h-10 max-w-full cursor-pointer items-center gap-1.5 rounded-control border px-1.5 font-semibold md:px-2 text-fg pointer-coarse:min-h-11 md:-mr-[9px] ${
                open ? "border-border-strong bg-surface-sunken" : "border-transparent hover:border-border-strong hover:bg-surface max-md:border-border"
              }`}
            >
              <PencilIcon className="size-3.5 shrink-0 text-fg-subtle" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{priceText}</span>
            </button>
          </span>
        </td>
        <td
          className={`${FIGURE_CELL} font-medium [grid-area:profit] ${
            figures && figures.profit < 0 ? "text-danger-text" : figures ? "text-success-text" : "text-fg-muted"
          }`}
        >
          <span className={PHONE_LABEL}>Profit</span>
          <span className={FIGURE}>{figures ? formatMinor(figures.profit, currency) : <span aria-label="Not priced">–</span>}</span>
        </td>
        <td className={`${FIGURE_CELL} font-medium text-fg [grid-area:margin]`}>
          <span className={PHONE_LABEL}>Margin</span>
          <span className={FIGURE}>{figures ? formatPercent(figures.margin) : <span aria-label="Not priced">–</span>}</span>
        </td>
      </tr>
      {open ? (
        <tr id={stripId} className="block border-t-0! md:table-row">
          <td colSpan={5} className="block pb-4 md:table-cell md:border-b md:border-border md:bg-surface md:px-3">
            <div className="rounded-card border border-border bg-surface p-3 md:border-0 md:border-t md:rounded-none md:px-0 md:pb-0">
              <PriceEditor
                title={row.title}
                currency={currency}
                cost={row.cost}
                current={row.price}
                text={text}
                touched={typed !== null}
                onTextChange={setTyped}
                parsed={parsed}
                failure={failed ? save?.error : undefined}
                published={published}
                takeFocus={editing}
                inputRef={input}
                onSave={commit}
                onCancel={closeEditor}
              />
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
