import { Button, Notice } from "@/components/ui";
import type { Currency } from "@/contract";
import type { BuildOutcome } from "./editor-state";
import type { ProfitSummary } from "@/features/profit/profit-summary";
import { ProfitTable } from "./profit-table";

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
  return (
    <section aria-labelledby="result-title" className="flex min-w-0 shrink-0 flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="result-title" tabIndex={-1} className="text-base font-semibold text-fg">
          Last change
        </h2>
        <p className="line-clamp-2 break-words text-sm text-fg" title={outcome.prompt}>
          &ldquo;{outcome.prompt}&rdquo;
        </p>
        <p className="text-sm text-fg-muted">{outcome.summary}</p>
      </div>

      {outcome.usedFallback ? (
        <Notice
          tone="warning"
          title="The request could not be turned into a store"
          action={
            <Button variant="secondary" size="sm" onClick={onTryAgain}>
              Try again
            </Button>
          }
        >
          A safe template was used instead. Your request is still in the box.
        </Notice>
      ) : null}

      <ProfitTable profit={profit} currency={currency} />
    </section>
  );
}
