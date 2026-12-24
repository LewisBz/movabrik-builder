import { Button, Notice } from "@/components/ui";
import type { Currency } from "@/contract";
import type { ProfitSummary } from "@/features/profit/profit-summary";
import { summaryText } from "@/features/versions/summary-text";
import { useCopy, useLanguage } from "@/i18n/language-context";
import type { BuildOutcome } from "./editor-state";
import { ProfitTable } from "./profit-table";
import { RESULT_COPY } from "./result-copy";

// What the last build did: the request, the change the revision records, and the margins of the products it chose.
export function ResultCard({
  outcome,
  profit,
  currency,
  onTryAgain,
}: {
  readonly outcome: BuildOutcome;
  readonly profit: ProfitSummary;
  readonly currency: Currency;
  readonly onTryAgain: () => void;
}) {
  const language = useLanguage();
  const copy = useCopy(RESULT_COPY);
  return (
    <section aria-labelledby="result-title" className="flex min-w-0 shrink-0 flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="result-title" tabIndex={-1} className="text-base font-semibold text-fg">
          {copy.lastChange}
        </h2>
        <p className="line-clamp-2 break-words text-sm text-fg" title={outcome.prompt}>
          &ldquo;{outcome.prompt}&rdquo;
        </p>
        <p className="text-sm text-fg-muted">{summaryText(outcome.summary, language)}</p>
      </div>

      {outcome.usedFallback ? (
        <Notice
          tone="warning"
          title={copy.fallbackTitle}
          action={
            <Button variant="secondary" size="sm" onClick={onTryAgain}>
              {copy.tryAgain}
            </Button>
          }
        >
          {copy.fallbackText}
        </Notice>
      ) : null}

      <ProfitTable profit={profit} currency={currency} />
    </section>
  );
}
