import { E164_DIGITS_PATTERN } from "@/config/patterns";
import type { Currency } from "@/contract";
import type { Language } from "@/i18n/language";
import { PHONE_COPY } from "./copy";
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
export function customerPhone(raw: string, currency: Currency, language: Language = "en"): CustomerPhone {
  const copy = PHONE_COPY[language];
  const text = raw.trim();
  const refuse = (reason: PhoneRefusal, message: string): CustomerPhone => ({ ok: false, reason, message });

  if (text === "") return refuse("empty", copy.none);
  if (!/^\+?[\d\s().-]+$/.test(text) || text.indexOf("+") > 0) {
    return refuse("characters", copy.characters);
  }

  const digits = text.replace(/\D/g, "");
  const market = WHATSAPP_COUNTRIES.find((country) => country.code === MARKET_OF_CURRENCY[currency]);
  if (market === undefined || market.dial === null || market.digits === null) {
    return refuse("invalid", copy.noMarket);
  }

  if (text.startsWith("+") || text.startsWith("00")) return internationalDigits(text.startsWith("+") ? digits : digits.slice(2), language);

  if (digits.length === market.digits) return accept(`${market.dial}${digits}`, market, language);
  if (digits.length === market.dial.length + market.digits && digits.startsWith(market.dial)) return accept(digits, market, language);
  return refuse("length", copy.length(market.digits, market.example));
}

// A number with its country code: a known code must have the length of that country, any other must be a valid
// international number.
function internationalDigits(digits: string, language: Language): CustomerPhone {
  const copy = PHONE_COPY[language];
  const known = WHATSAPP_COUNTRIES.find(
    (country): country is WhatsappCountry & { readonly dial: string; readonly digits: number } =>
      country.dial !== null && country.digits !== null && digits.startsWith(country.dial),
  );
  if (known !== undefined) {
    if (digits.length !== known.dial.length + known.digits) {
      return {
        ok: false,
        reason: "length",
        message: copy.codeLength(known.dial, known.digits),
      };
    }
    return { ok: true, digits };
  }
  if (!E164_DIGITS_PATTERN.test(digits)) {
    return { ok: false, reason: "invalid", message: copy.international };
  }
  return { ok: true, digits };
}

function accept(digits: string, market: WhatsappCountry, language: Language): CustomerPhone {
  if (E164_DIGITS_PATTERN.test(digits)) return { ok: true, digits };
  const copy = PHONE_COPY[language];
  return { ok: false, reason: "invalid", message: copy.invalid(copy.countries[market.code]) };
}
