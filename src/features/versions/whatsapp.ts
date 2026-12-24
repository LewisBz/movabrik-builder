import { E164_DIGITS_PATTERN } from "@/contract";

// The markets the store owners sell in. A dial code and a national length: the number is then stored as the contract
// keeps it, digits only with the country code and no plus sign. "OTHER" takes any full international number.
export const WHATSAPP_COUNTRIES = [
  { code: "CO", name: "Colombia", dial: "57", digits: 10, example: "300 123 4567" },
  { code: "MX", name: "Mexico", dial: "52", digits: 10, example: "55 1234 5678" },
  { code: "PE", name: "Peru", dial: "51", digits: 9, example: "912 345 678" },
  { code: "CL", name: "Chile", dial: "56", digits: 9, example: "9 1234 5678" },
  { code: "US", name: "United States", dial: "1", digits: 10, example: "415 555 0100" },
  { code: "OTHER", name: "Other country", dial: null, digits: null, example: "+44 7700 900123" },
] as const;

export type WhatsappCountry = (typeof WHATSAPP_COUNTRIES)[number];
export type WhatsappCountryCode = WhatsappCountry["code"];

export type WhatsappResult = { readonly ok: true; readonly value: string | null } | { readonly ok: false; readonly message: string };

const ALLOWED_CHARACTERS = /^[\d\s().+-]*$/;

// An empty field means "no number". Anything else must be exactly what the country needs, after the dial code is
// removed when it was typed too. The value is what updateStoreSettings receives.
export function normaliseWhatsapp(code: WhatsappCountryCode, input: string): WhatsappResult {
  const trimmed = input.trim();
  if (trimmed === "") return { ok: true, value: null };
  const country = WHATSAPP_COUNTRIES.find((item) => item.code === code) ?? WHATSAPP_COUNTRIES[0];
  if (!ALLOWED_CHARACTERS.test(trimmed)) {
    return { ok: false, message: `Use digits only, for example ${country.example}.` };
  }
  const digits = trimmed.replace(/\D/g, "");

  if (country.dial === null || country.digits === null) {
    if (!E164_DIGITS_PATTERN.test(digits)) {
      return { ok: false, message: `Enter the full number with its country code, for example ${country.example}.` };
    }
    return { ok: true, value: digits };
  }

  const dial = country.dial;
  const national = digits.length === dial.length + country.digits && digits.startsWith(dial) ? digits.slice(dial.length) : digits;
  if (national.length !== country.digits) {
    return { ok: false, message: `Enter the ${country.digits}-digit number without the country code.` };
  }
  return { ok: true, value: `${dial}${national}` };
}

// Reads a saved number back into the form: the market it belongs to and the part after its dial code.
export function splitWhatsapp(phone: string | null): { readonly code: WhatsappCountryCode; readonly national: string } {
  if (phone === null) return { code: "CO", national: "" };
  for (const country of WHATSAPP_COUNTRIES) {
    if (country.dial === null || country.digits === null) continue;
    if (phone.startsWith(country.dial) && phone.length === country.dial.length + country.digits) {
      return { code: country.code, national: phone.slice(country.dial.length) };
    }
  }
  return { code: "OTHER", national: phone };
}
