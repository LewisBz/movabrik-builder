import { E164_DIGITS_PATTERN, type Currency } from "@/contract";
import { WHATSAPP_COUNTRIES, type WhatsappCountry, type WhatsappCountryCode } from "./whatsapp";

// Customers type their phone in many shapes. The store's currency says which market a number without a plus sign
// belongs to, and a link is built only when the digits are certainly a whole international number.

const MARKET_OF_CURRENCY: Readonly<Record<Currency, WhatsappCountryCode>> = {
  COP: "CO",
  MXN: "MX",
  PEN: "PE",
  CLP: "CL",
  USD: "US",
};

export type PhoneRefusal = "empty" | "characters" | "length" | "invalid";

export type CustomerPhone =
  | { readonly ok: true; readonly digits: string }
  | { readonly ok: false; readonly reason: PhoneRefusal; readonly message: string };

// Digits only, with the country code, as wa.me and tel: links take them. A refusal says what to type instead.
export function customerPhone(raw: string, currency: Currency): CustomerPhone {
  const text = raw.trim();
  const refuse = (reason: PhoneRefusal, message: string): CustomerPhone => ({ ok: false, reason, message });

  if (text === "") return refuse("empty", "This order has no phone number.");
  if (!/^\+?[\d\s().-]+$/.test(text) || text.indexOf("+") > 0) {
    return refuse("characters", "The phone has letters or extra signs. Copy it and check it by hand.");
  }

  const digits = text.replace(/\D/g, "");
  const market = WHATSAPP_COUNTRIES.find((country) => country.code === MARKET_OF_CURRENCY[currency]);
  if (market === undefined || market.dial === null || market.digits === null) {
    return refuse("invalid", "The store's market is not known. Copy the phone and check it by hand.");
  }

  if (text.startsWith("+") || text.startsWith("00")) return internationalDigits(text.startsWith("+") ? digits : digits.slice(2));

  if (digits.length === market.digits) return accept(`${market.dial}${digits}`, market);
  if (digits.length === market.dial.length + market.digits && digits.startsWith(market.dial)) return accept(digits, market);
  return refuse("length", `Enter the ${market.digits}-digit number, or start with + and the country code, for example ${market.example}.`);
}

// A number with its country code: a known code must have the length of that country, any other must be a valid
// international number.
function internationalDigits(digits: string): CustomerPhone {
  const known = WHATSAPP_COUNTRIES.find(
    (country): country is WhatsappCountry & { readonly dial: string; readonly digits: number } =>
      country.dial !== null && country.digits !== null && digits.startsWith(country.dial),
  );
  if (known !== undefined) {
    if (digits.length !== known.dial.length + known.digits) {
      return {
        ok: false,
        reason: "length",
        message: `The number for +${known.dial} should have ${known.digits} digits after the code. Check it by hand.`,
      };
    }
    return { ok: true, digits };
  }
  if (!E164_DIGITS_PATTERN.test(digits)) {
    return { ok: false, reason: "invalid", message: "The number is not a valid international number. Copy it and check it by hand." };
  }
  return { ok: true, digits };
}

function accept(digits: string, market: WhatsappCountry): CustomerPhone {
  return E164_DIGITS_PATTERN.test(digits) ? { ok: true, digits } : { ok: false, reason: "invalid", message: `The ${market.name} number is not valid.` };
}
