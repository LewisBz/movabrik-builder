import type { Currency } from "./catalogs";

// Calling code and length of a national number in the country of each currency.
const COUNTRIES: Readonly<Record<Currency, { readonly code: string; readonly length: number }>> = {
  COP: { code: "57", length: 10 },
  MXN: { code: "52", length: 10 },
  PEN: { code: "51", length: 9 },
  CLP: { code: "56", length: 9 },
  USD: { code: "1", length: 10 },
};

// The same for every way of writing one phone number: "+57 300 123 4567" and "3001234567" are one customer.
export function phoneKey(phone: string, currency: Currency): string {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  const { code, length } = COUNTRIES[currency];
  if (digits.startsWith(code) && digits.length === code.length + length) return digits.slice(code.length);
  return digits || phone.trim();
}
