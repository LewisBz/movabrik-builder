import { ID_PATTERN } from "@/config/patterns";
import { MAX_ORDER_LINES, QUANTITY_RANGE } from "@/contract/limits";

// The cart keeps product ids and quantities only. Prices always come from the store's current products.
export const CART_VERSION = 1;

export interface CartLine {
  readonly productId: string;
  readonly quantity: number;
}

// The fields of a product the cart needs. Everything else is ignored.
export interface PricedProduct {
  readonly id: string;
  readonly title: string;
  readonly price: number;
}

export type AddStatus = "added" | "updated" | "limit" | "full";

// Checked by hand: a visitor's phone should not load a validation library to read a list of two fields.
function hasOnly<K extends string>(value: unknown, keys: readonly K[]): value is Record<K, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const found = Object.keys(value);
  return found.length === keys.length && keys.every((key) => found.includes(key));
}

function readLine(value: unknown): CartLine | null {
  if (!hasOnly(value, ["productId", "quantity"])) return null;
  const { productId, quantity } = value;
  if (typeof productId !== "string" || !ID_PATTERN.test(productId)) return null;
  if (typeof quantity !== "number" || !Number.isInteger(quantity)) return null;
  if (quantity < QUANTITY_RANGE.min || quantity > QUANTITY_RANGE.max) return null;
  return { productId, quantity };
}

// Reads what storage holds. Anything unreadable is dropped line by line, so one bad line never empties a good cart.
export function parseStoredCart(text: string | null): CartLine[] {
  if (text === null) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return [];
  }
  if (!hasOnly(raw, ["version", "lines"]) || raw.version !== CART_VERSION || !Array.isArray(raw.lines)) return [];

  const lines: CartLine[] = [];
  const seen = new Set<string>();
  for (const candidate of raw.lines) {
    const line = readLine(candidate);
    if (line === null || seen.has(line.productId)) continue;
    seen.add(line.productId);
    lines.push(line);
    if (lines.length === MAX_ORDER_LINES) break;
  }
  return lines;
}

export function serializeCart(lines: readonly CartLine[]): string {
  return JSON.stringify({ version: CART_VERSION, lines: lines.map(({ productId, quantity }) => ({ productId, quantity })) });
}

export function quantityOf(lines: readonly CartLine[], productId: string): number {
  return lines.find((line) => line.productId === productId)?.quantity ?? 0;
}

export function cartCount(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

function clampQuantity(value: number): number {
  return Math.min(QUANTITY_RANGE.max, Math.max(QUANTITY_RANGE.min, value));
}

export function addToCart(lines: readonly CartLine[], productId: string, step = 1): { status: AddStatus; lines: CartLine[] } {
  const existing = lines.find((line) => line.productId === productId);
  if (existing) {
    if (existing.quantity >= QUANTITY_RANGE.max) return { status: "limit", lines: [...lines] };
    const quantity = clampQuantity(existing.quantity + step);
    return {
      status: "updated",
      lines: lines.map((line) => (line.productId === productId ? { productId, quantity } : line)),
    };
  }
  if (lines.length >= MAX_ORDER_LINES) return { status: "full", lines: [...lines] };
  return { status: "added", lines: [...lines, { productId, quantity: clampQuantity(step) }] };
}

// A quantity below one removes the line. An unknown product changes nothing.
export function changeQuantity(lines: readonly CartLine[], productId: string, delta: number): CartLine[] {
  const existing = lines.find((line) => line.productId === productId);
  if (!existing) return [...lines];
  const next = existing.quantity + delta;
  if (next < QUANTITY_RANGE.min) return removeFromCart(lines, productId);
  return lines.map((line) => (line.productId === productId ? { productId, quantity: clampQuantity(next) } : line));
}

export function removeFromCart(lines: readonly CartLine[], productId: string): CartLine[] {
  return lines.filter((line) => line.productId !== productId);
}

// Keeps the lines whose product is still sold at a price. Lists the ids of the ones that were dropped.
export function reconcileCart(
  lines: readonly CartLine[],
  products: readonly PricedProduct[],
): { lines: CartLine[]; removed: string[] } {
  const byId = new Map(products.map((product) => [product.id, product]));
  const kept: CartLine[] = [];
  const removed: string[] = [];
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (product && product.price > 0) kept.push(line);
    else removed.push(line.productId);
  }
  return { lines: kept, removed };
}

export interface CartRow {
  readonly productId: string;
  readonly title: string;
  readonly unitPrice: number;
  readonly quantity: number;
  readonly lineTotal: number;
}

export interface CartSummary {
  readonly rows: CartRow[];
  readonly subtotal: number;
  readonly count: number;
}

// Totals in minor units, priced from the current products. A line without a current product is left out.
export function cartSummary(lines: readonly CartLine[], products: readonly PricedProduct[]): CartSummary {
  const byId = new Map(products.map((product) => [product.id, product]));
  const rows: CartRow[] = [];
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product || product.price <= 0) continue;
    rows.push({
      productId: line.productId,
      title: product.title,
      unitPrice: product.price,
      quantity: line.quantity,
      lineTotal: product.price * line.quantity,
    });
  }
  return {
    rows,
    subtotal: rows.reduce((sum, row) => sum + row.lineTotal, 0),
    count: rows.reduce((sum, row) => sum + row.quantity, 0),
  };
}

