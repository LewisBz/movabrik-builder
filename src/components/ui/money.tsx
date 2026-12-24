import { formatMoney, type Currency } from "@/contract";
import { cn } from "./cn";

export function Money({
  amount,
  currency,
  locale = "en-US",
  className,
}: Readonly<{ amount: number; currency: Currency; locale?: string; className?: string }>) {
  return <span className={cn("whitespace-nowrap tabular-nums", className)}>{formatMoney(amount, currency, locale)}</span>;
}
