import type { Currency } from "@/contract";
import { formatMinor, formatPercent, type ProfitSummary } from "@/features/profit/profit-summary";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { RESULT_COPY } from "./result-copy";

// The merchant's margin view. Numbers only, currency named once in the caption, so it fits a 360 px panel. Each figure
// takes the width of its own words, which are longer in Spanish, and the name of the product takes the rest.
export function ProfitTable({ profit, currency }: { readonly profit: ProfitSummary; readonly currency: Currency }) {
  const language = useLanguage();
  const copy = useCopy(RESULT_COPY);
  if (profit.lines.length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-fg">{copy.profitInView}</p>
        <p className="text-sm text-fg-muted">{copy.noProfit}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="mb-2 text-left text-sm font-medium text-fg">
            {copy.profitInView} <span className="font-normal text-fg-muted">({currency})</span>
          </caption>
          <thead>
            <tr className="border-b border-border text-xs text-fg-muted">
              <th scope="col" className="py-2 pr-1 font-medium">
                {copy.product}
              </th>
              <th scope="col" className="w-px py-2 pl-2 text-right font-medium whitespace-nowrap">
                {copy.cost}
              </th>
              <th scope="col" className="w-px py-2 pl-2 text-right font-medium whitespace-nowrap">
                {copy.price}
              </th>
              <th scope="col" className="w-px py-2 pl-2 text-right font-medium whitespace-nowrap">
                {copy.profit}
              </th>
              <th scope="col" className="w-px py-2 pl-2 text-right font-medium whitespace-nowrap">
                {copy.margin}
              </th>
            </tr>
          </thead>
          <tbody>
            {profit.lines.map((line) => (
              <tr key={line.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="min-w-16 py-2 pr-1 text-sm font-normal wrap-anywhere text-fg">
                  {line.title}
                </th>
                <td className="py-2 pl-2 text-right whitespace-nowrap text-xs tabular-nums text-fg-muted">{formatMinor(line.cost, currency, language)}</td>
                <td className="py-2 pl-2 text-right whitespace-nowrap text-xs tabular-nums text-fg">{formatMinor(line.price, currency, language)}</td>
                <td
                  className={`py-2 pl-2 text-right text-xs font-medium whitespace-nowrap tabular-nums ${line.profit < 0 ? "text-danger-text" : "text-success-text"}`}
                >
                  {formatMinor(line.profit, currency, language)}
                </td>
                <td className="py-2 pl-2 text-right whitespace-nowrap text-xs font-medium tabular-nums text-fg">{formatPercent(line.margin, language)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={4} className="pt-3 text-left text-sm font-medium text-fg">
                {copy.averageMargin}
              </th>
              <td className="pt-3 pl-1 text-right text-sm font-semibold tabular-nums text-fg">
                {profit.averageMargin === null ? "–" : formatPercent(profit.averageMargin, language)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-fg-muted">{copy.marginHint}</p>
    </div>
  );
}
