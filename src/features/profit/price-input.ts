import { MINOR_UNIT_DIGITS, MONEY_MAX_MINOR, formatMoney, type Currency } from "@/contract";

// Reads a price the way people type it in the region: "1.234.567", "1,234,567" or "1234567". A decimal part is
// accepted only where the currency has minor units, and anything ambiguous is refused with the reason.

export type PriceRefusal =
  | "empty"
  | "negative"
  | "spaces"
  | "characters"
  | "edge"
  | "separators"
  | "no-minor-units"
  | "too-many-decimals"
  | "too-large";

export type PriceParse = { readonly ok: true; readonly minor: number } | { readonly ok: false; readonly reason: PriceRefusal; readonly message: string };

const MAX_WHOLE_DIGITS = 12;

export function parsePrice(raw: string, currency: Currency): PriceParse {
  const digits = MINOR_UNIT_DIGITS[currency];
  const text = raw.trim();
  const refuse = (reason: PriceRefusal, message: string): PriceParse => ({ ok: false, reason, message });

  // Examples are written the way the currency is usually typed, so copying one never changes its value.
  const example = digits === 0 ? "92.000 or 92000" : "92.50 or 1250";

  if (text === "") return refuse("empty", `Type a price, for example ${example}. Type 0 to take the product off sale.`);
  if (/^[-\u2212\u2013]/.test(text)) return refuse("negative", "A price cannot be negative. Type 0 to take the product off sale.");
  if (!/^[0-9.,\s]+$/.test(text)) {
    return refuse("characters", `Type the number only, without signs or letters, for example ${example}.`);
  }
  if (/\s/.test(text)) return refuse("spaces", `Remove the spaces. Type the price like ${example}.`);
  if (/^[.,]|[.,]$/.test(text)) return refuse("edge", `Type a digit on both sides of the dot or comma, for example ${example}.`);

  const split = splitParts(text);
  if (split === null) {
    return refuse("separators", "The dots or commas do not make sense. Thousands are groups of three digits, like 1.234.567.");
  }
  const { whole, fraction } = split;

  if (fraction !== null) {
    if (digits === 0) {
      return refuse("no-minor-units", `${currency} has no cents. Type whole units, for example ${example}.`);
    }
    if (fraction.length > digits) {
      return refuse("too-many-decimals", "Use at most two decimals, for example 92.50.");
    }
  }

  const wholeDigits = whole.replace(/^0+(?=\d)/, "");
  if (wholeDigits.length > MAX_WHOLE_DIGITS) return refuse("too-large", tooLarge(currency));
  const fractionDigits = (fraction ?? "").padEnd(digits, "0");
  const minor = Number(wholeDigits) * 10 ** digits + (digits === 0 ? 0 : Number(fractionDigits));
  if (minor > MONEY_MAX_MINOR) return refuse("too-large", tooLarge(currency));
  return { ok: true, minor };
}

function tooLarge(currency: Currency): string {
  return `The price can be at most ${formatMoney(MONEY_MAX_MINOR, currency, "en-US")}.`;
}

// Splits the text into whole digits and an optional decimal part, or returns null when the separators do not
// match one of the readings: a single decimal separator, or thousands groups of exactly three digits.
function splitParts(text: string): { readonly whole: string; readonly fraction: string | null } | null {
  const dots = text.split(".").length - 1;
  const commas = text.split(",").length - 1;

  if (dots > 0 && commas > 0) {
    const decimal = text.lastIndexOf(".") > text.lastIndexOf(",") ? "." : ",";
    const thousands = decimal === "." ? "," : ".";
    const cut = text.lastIndexOf(decimal);
    const wholePart = text.slice(0, cut);
    const fractionPart = text.slice(cut + 1);
    if (wholePart.includes(decimal) || fractionPart.includes(thousands) || fractionPart.includes(decimal)) return null;
    if (!groupsOk(wholePart, thousands)) return null;
    return { whole: wholePart.split(thousands).join(""), fraction: fractionPart };
  }

  if (dots + commas === 0) return { whole: text, fraction: null };

  const separator = dots > 0 ? "." : ",";
  const parts = text.split(separator);
  if (parts.length === 2) {
    const [head, tail] = parts as [string, string];
    // Exactly three digits after one separator can only be a thousands group: a price has at most two decimals.
    if (tail.length === 3) {
      if (head.length > 3) return null;
      return { whole: head + tail, fraction: null };
    }
    return { whole: head, fraction: tail };
  }
  if (!groupsOk(text, separator)) return null;
  return { whole: parts.join(""), fraction: null };
}

function groupsOk(text: string, separator: string): boolean {
  const groups = text.split(separator);
  const [first, ...rest] = groups;
  if (first === undefined || first.length < 1 || first.length > 3) return false;
  return rest.every((group) => group.length === 3);
}
