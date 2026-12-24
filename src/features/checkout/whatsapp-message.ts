import { E164_DIGITS_PATTERN, formatMoney, type Currency, type Language } from "@/contract";

// WhatsApp messages stay short enough to send and read on a phone. Longer carts are cut, and the cut is said.
export const MESSAGE_MAX_LENGTH = 1000;
const ADDRESS_MAX = 160;
const NOTES_MAX = 120;

export interface MessageLine {
  readonly title: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly lineTotal: number;
}

export interface OrderMessageInput {
  readonly language: Language;
  readonly storeName: string;
  readonly orderNumber: string;
  readonly lines: readonly MessageLine[];
  readonly total: number;
  readonly currency: Currency;
  readonly customer: { readonly name: string; readonly address: string; readonly city: string; readonly notes: string };
}

const LOCALE = { es: "es-CO", en: "en-US" } as const;

const WORDS = {
  es: {
    greeting: (store: string) => `Hola, quiero confirmar mi pedido en ${store}.`,
    order: "Pedido",
    items: "Productos",
    each: "c/u",
    total: "Total",
    payment: "Pago contra entrega",
    name: "Nombre",
    address: "Dirección",
    city: "Ciudad",
    notes: "Notas",
    more: (count: number) => (count === 1 ? "y 1 producto más" : `y ${count} productos más`),
  },
  en: {
    greeting: (store: string) => `Hello, I would like to confirm my order at ${store}.`,
    order: "Order",
    items: "Items",
    each: "each",
    total: "Total",
    payment: "Cash on delivery",
    name: "Name",
    address: "Address",
    city: "City",
    notes: "Notes",
    more: (count: number) => (count === 1 ? "and 1 more product" : `and ${count} more products`),
  },
} as const;

// Customer and merchant text is plain text: no emoji or pictographs, and no line breaks inside one field.
export function plainText(value: string): string {
  return value
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cut(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 3).trimEnd()}...`;
}

interface Parts {
  readonly storeName: string;
  readonly orderNumber: string;
  readonly customer: OrderMessageInput["customer"];
  readonly total: string;
}

function compose(language: Language, parts: Parts, lineTexts: readonly string[], omitted: number): string {
  const words = WORDS[language];
  const out: string[] = [words.greeting(parts.storeName), "", `${words.order}: ${parts.orderNumber}`, "", `${words.items}:`];
  out.push(...lineTexts);
  if (omitted > 0) out.push(words.more(omitted));
  out.push("", `${words.total}: ${parts.total}`, words.payment, "");
  out.push(`${words.name}: ${parts.customer.name}`);
  out.push(`${words.address}: ${parts.customer.address}`);
  out.push(`${words.city}: ${parts.customer.city}`);
  if (parts.customer.notes !== "") out.push(`${words.notes}: ${parts.customer.notes}`);
  return out.join("\n");
}

// The order message in the store's language, with plain text only. Pure, so it is tested on its own.
export function buildOrderMessage(input: OrderMessageInput): string {
  const locale = LOCALE[input.language];
  const words = WORDS[input.language];
  const money = (minor: number) => formatMoney(minor, input.currency, locale);
  const parts: Parts = {
    storeName: plainText(input.storeName),
    orderNumber: plainText(input.orderNumber),
    customer: {
      name: plainText(input.customer.name),
      address: cut(plainText(input.customer.address), ADDRESS_MAX),
      city: plainText(input.customer.city),
      notes: cut(plainText(input.customer.notes), NOTES_MAX),
    },
    total: `${money(input.total)} ${input.currency}`,
  };
  const lineTexts = input.lines.map(
    (line) => `- ${line.quantity} x ${plainText(line.title)}, ${money(line.unitPrice)} ${words.each}: ${money(line.lineTotal)}`,
  );

  for (let kept = lineTexts.length; kept >= 0; kept -= 1) {
    const text = compose(input.language, parts, lineTexts.slice(0, kept), lineTexts.length - kept);
    if (text.length <= MESSAGE_MAX_LENGTH) return text;
  }
  return compose(input.language, parts, [], lineTexts.length);
}

// The wa.me link for a store number of digits only, with the text encoded. No number, no link.
export function buildWhatsappUrl(phone: string | null, text: string): string | null {
  if (phone === null || !E164_DIGITS_PATTERN.test(phone)) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
