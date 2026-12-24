"use client";

import { useEffect, useId, useState, type KeyboardEvent, type RefObject } from "react";
import { describeError } from "@/config/errors";
import { Button, Input } from "@/components/ui";
import { MONEY_MAX_MINOR, marginRatio, profit, type Currency, type GatewayError } from "@/contract";
import { formatMinor, formatPercent } from "@/features/profit/profit-summary";
import type { PriceParse } from "@/features/profit/price-input";
import { parseTargetMargin, priceForMargin } from "@/features/profit/margin-target";

export interface PriceEditorProps {
  readonly title: string;
  readonly currency: Currency;
  readonly cost: number;
  // The price the product has now, before this edit.
  readonly current: number;
  readonly text: string;
  // False until the merchant types, so an empty field is not reported as a mistake.
  readonly touched: boolean;
  readonly onTextChange: (text: string) => void;
  readonly parsed: PriceParse;
  // Set when the last save failed. The typed text stays in the field, so the user can try again.
  readonly failure: GatewayError | undefined;
  readonly published: boolean;
  // Only an editor the merchant opened takes the focus; one that opens because a save failed leaves it alone.
  readonly takeFocus: boolean;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly onSave: () => void;
  readonly onCancel: () => void;
}

// The editor in the strip under a product. Enter saves, Escape cancels; the buttons do the same for touch.
// Nothing here blocks a save: a price below the cost is only pointed out.
export function PriceEditor(props: PriceEditorProps) {
  const { currency, cost, current, text, parsed, failure, inputRef, onSave, onCancel } = props;
  const id = useId();
  const messageId = `${id}-message`;

  const { takeFocus } = props;
  useEffect(() => {
    if (!takeFocus) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [takeFocus, inputRef]);

  function onPriceKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onSave();
    }
  }

  function onAnyKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onCancel();
  }

  const invalid = !parsed.ok && (props.touched || text !== "");
  const loss = parsed.ok ? belowCostWarning(parsed.minor, cost, currency) : null;
  const figures = parsed.ok && parsed.minor > 0 ? { profit: profit(parsed.minor, cost), margin: marginRatio(parsed.minor, cost) } : null;
  const profitTone = figures === null ? "text-fg-muted" : figures.profit < 0 ? "text-danger-text" : "text-success-text";

  return (
    <div role="group" aria-label={`Edit price of ${props.title}`} onKeyDown={onAnyKey} className="flex flex-col gap-4">
      <div className="grid gap-x-8 gap-y-3 md:grid-cols-[17rem_auto_auto] md:items-start md:justify-start">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={id} className="text-sm font-medium text-fg">
            Price in {currency}
          </label>
          <Input
            ref={inputRef}
            id={id}
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            value={text}
            onChange={(event) => props.onTextChange(event.target.value)}
            onKeyDown={onPriceKey}
            aria-invalid={invalid || undefined}
            aria-describedby={messageId}
            className="tabular-nums"
          />
          {/* Always here, so that what the text is read as is announced as it changes. */}
          <p id={messageId} role="status" className="text-sm">
            {!parsed.ok ? (
              <span className={invalid ? "text-danger-text" : "text-fg-muted"}>{parsed.message}</span>
            ) : (
              <>
                <span className="text-fg-muted">
                  {parsed.minor === 0 ? "Reads as 0: the product goes off sale." : `Reads as ${formatMinor(parsed.minor, currency)} ${currency}.`}
                </span>
                {loss ? <span className="mt-1 block font-medium text-warning-text">{loss}</span> : null}
              </>
            )}
          </p>
        </div>

        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <div className="flex min-w-24 flex-col gap-1">
            <dt className="text-sm text-fg-muted">Profit per sale</dt>
            <dd className={`flex min-h-10 items-center text-lg font-semibold tabular-nums pointer-coarse:min-h-11 ${profitTone}`}>
              {figures ? formatMinor(figures.profit, currency) : "–"}
            </dd>
          </div>
          <div className="flex min-w-24 flex-col gap-1">
            <dt className="text-sm text-fg-muted">Margin</dt>
            <dd className="flex min-h-10 items-center gap-2 text-lg font-semibold tabular-nums text-fg pointer-coarse:min-h-11">
              {figures ? formatPercent(figures.margin) : "–"}
              {current > 0 && parsed.ok && parsed.minor !== current ? (
                <span className="text-sm font-normal whitespace-nowrap text-fg-muted">was {formatPercent(marginRatio(current, cost))}</span>
              ) : null}
            </dd>
          </div>
        </dl>

        <div className="flex gap-2 md:pt-6">
          <Button onClick={onSave} disabled={!parsed.ok} className="max-md:flex-1">
            Save price
          </Button>
          <Button variant="secondary" onClick={onCancel} className="max-md:flex-1">
            Cancel
          </Button>
        </div>
      </div>

      {failure ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-danger-text/30 bg-danger-subtle p-3 text-sm">
          <p className="text-fg">
            <span className="font-medium">Price not saved: {describeError(failure).title.toLowerCase()}.</span>{" "}
            <span className="text-fg-muted">{describeError(failure).action} Your typed price is still here.</span>
          </p>
          <Button size="sm" variant="secondary" onClick={onSave} disabled={!parsed.ok}>
            Try again
          </Button>
        </div>
      ) : null}

      <MarginHelper
        cost={cost}
        currency={currency}
        onPrice={(price) => {
          props.onTextChange(formatMinor(price, currency));
          inputRef.current?.focus();
        }}
      />

      <p className="text-xs text-fg-muted">
        {props.published ? "Your published store shows the new price as soon as it is saved." : "Your store shows this price once you publish it."}
        <span className="pointer-coarse:hidden"> Enter saves, Escape cancels.</span>
      </p>
    </div>
  );
}

// Fills the price field with the price that gives the target margin, rounded up to a whole step. The merchant
// still saves it.
function MarginHelper({ cost, currency, onPrice }: { readonly cost: number; readonly currency: Currency; readonly onPrice: (price: number) => void }) {
  const id = useId();
  const [target, setTarget] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function calculate() {
    const chosen = parseTargetMargin(target);
    if (!chosen.ok) {
      setProblem(chosen.message);
      return;
    }
    const price = priceForMargin(cost, chosen.percent);
    if (price > MONEY_MAX_MINOR) {
      setProblem(`That margin needs a price above ${formatMinor(MONEY_MAX_MINOR, currency)}. Try a lower margin.`);
      return;
    }
    setProblem(null);
    onPrice(price);
  }

  return (
    <div className="flex flex-col gap-1 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <label htmlFor={id} className="text-sm text-fg-muted max-md:w-full">
          Or start from a target margin
        </label>
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={target}
          onChange={(event) => {
            setTarget(event.target.value);
            setProblem(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            calculate();
          }}
          aria-invalid={problem !== null || undefined}
          aria-describedby={problem !== null ? `${id}-problem` : undefined}
          className="w-20! tabular-nums"
        />
        <span aria-hidden="true" className="text-sm text-fg-muted">
          %
        </span>
        <Button variant="secondary" onClick={calculate}>
          Calculate price
        </Button>
      </div>
      <p id={`${id}-problem`} role="status" className="text-sm text-danger-text">
        {problem}
      </p>
    </div>
  );
}

// A sale that would not cover the cost is pointed out, never refused.
function belowCostWarning(minor: number, cost: number, currency: Currency): string | null {
  if (cost <= 0 || minor === 0) return null;
  if (minor < cost) {
    return `This price is below the cost. Each sale loses ${formatMinor(cost - minor, currency)} ${currency}. You can still save it.`;
  }
  if (minor === cost) {
    return "This price equals the cost, so each sale keeps nothing. You can still save it.";
  }
  return null;
}
