import type { Currency } from "@/contract/catalogs";
// The module itself, not the contract index: client code reaches this through the shared UI index, and the
// index would bring every schema with it.
import { formatMoney } from "@/contract/money";
import { cn } from "./cn";

export function Money({
  amount,
  currency,
  locale = "en-US",
  className,
}: Readonly<{ amount: number; currency: Currency; locale?: string; className?: string }>) {
  return <span className={cn("whitespace-nowrap tabular-nums", className)}>{formatMoney(amount, currency, locale)}</span>;
}
