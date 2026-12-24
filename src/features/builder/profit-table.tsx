import type { Currency } from "@/contract";
import { formatMinor, formatPercent, type ProfitSummary } from "@/features/profit/profit-summary";

// The merchant's margin view. Numbers only, currency named once in the caption, so it fits a 360 px panel.
export function ProfitTable({ profit, currency }: { readonly profit: ProfitSummary; readonly currency: Currency }) {
  if (profit.lines.length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-fg">Profit in view</p>
        <p className="text-sm text-fg-muted">No priced products are shown in this store yet, so there is no profit to show.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="mb-2 text-left text-sm font-medium text-fg">
          Profit in view <span className="font-normal text-fg-muted">({currency})</span>
        </caption>
        <colgroup>
          <col className="w-[36%]" />
          <col className="w-[17%]" />
          <col className="w-[18%]" />
          <col className="w-[15%]" />
          <col className="w-[14%]" />
        </colgroup>
        <thead>
          <tr className="border-b border-border text-xs text-fg-muted">
            <th scope="col" className="py-2 pr-1 font-medium">
              Product
            </th>
            <th scope="col" className="py-2 pl-1 text-right font-medium">
              Cost
            </th>
            <th scope="col" className="py-2 pl-1 text-right font-medium">
              Price
            </th>
            <th scope="col" className="py-2 pl-1 text-right font-medium">
              Profit
            </th>
            <th scope="col" className="py-2 pl-1 text-right font-medium">
              Margin
            </th>
          </tr>
        </thead>
        <tbody>
          {profit.lines.map((line) => (
            <tr key={line.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-2 pr-1 text-sm font-normal break-words text-fg">
                {line.title}
              </th>
              <td className="py-2 pl-1 text-right text-xs tabular-nums text-fg-muted">{formatMinor(line.cost, currency)}</td>
              <td className="py-2 pl-1 text-right text-xs tabular-nums text-fg">{formatMinor(line.price, currency)}</td>
              <td
                className={`py-2 pl-1 text-right text-xs font-medium tabular-nums ${line.profit < 0 ? "text-danger-text" : "text-success-text"}`}
              >
                {formatMinor(line.profit, currency)}
              </td>
              <td className="py-2 pl-1 text-right text-xs font-medium tabular-nums text-fg">{formatPercent(line.margin)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={4} className="pt-3 text-left text-sm font-medium text-fg">
              Average margin
            </th>
            <td className="pt-3 pl-1 text-right text-sm font-semibold tabular-nums text-fg">
              {profit.averageMargin === null ? "–" : formatPercent(profit.averageMargin)}
            </td>
          </tr>
        </tfoot>
      </table>
    <p className="text-xs text-fg-muted">Average margin is total profit divided by total price.</p>
    </div>
  );
}
