import type { Order, OrderItem } from "@/contract";
import { searchKey } from "@/features/catalog/product-list";
import type { Language } from "@/i18n/language";
import { ORDER_LIST_COPY } from "./order-list-copy";

// The rules of the orders list: periods, the summary, search, the short item text, the pages and the
// new-order marks. Pure functions only, so the screen and the tests share one behaviour. Every amount is in minor
// units, and every margin is the one stored on the order when it was placed.

export const PERIODS = ["today", "7d", "30d", "all"] as const;
export type Period = (typeof PERIODS)[number];

export function parsePeriod(raw: string | null): Period {
  return PERIODS.find((candidate) => candidate === raw) ?? "all";
}

// Local calendar days: today starts at local midnight, and 7 or 30 days include today as their first day.
export function periodStart(period: Period, now: Date): Date | null {
  if (period === "all") return null;
  const back = period === "today" ? 0 : period === "7d" ? 6 : 29;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
}

export function inPeriod(order: Order, period: Period, now: Date): boolean {
  const start = periodStart(period, now);
  return start === null || Date.parse(order.createdAt) >= start.getTime();
}

export interface OrdersSummary {
  readonly count: number;
  readonly sales: number;
  readonly profit: number;
  // Total profit over total sales. Null when nothing was sold in the period.
  readonly averageMargin: number | null;
}

export function summarize(orders: readonly Order[]): OrdersSummary {
  const sales = orders.reduce((sum, order) => sum + order.total, 0);
  const profit = orders.reduce((sum, order) => sum + order.margin, 0);
  return { count: orders.length, sales, profit, averageMargin: sales === 0 ? null : profit / sales };
}

export function summarizeFor(orders: readonly Order[], period: Period, now: Date): OrdersSummary {
  return summarize(orders.filter((order) => inPeriod(order, period, now)));
}

// Newest first. Ties fall back to the id, so the order is the same on every render.
export function sortNewestFirst(orders: readonly Order[]): Order[] {
  return [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export const PAGE_SIZE = 50;

// The first `pages` pages of the list, so "show more" never rebuilds what is already on screen.
export function pageOf<T>(items: readonly T[], pages: number): T[] {
  return items.slice(0, pages * PAGE_SIZE);
}

// Product lines in short: the first line, then how many other lines the order has.
export function itemsSummary(items: readonly OrderItem[], language: Language = "en"): string {
  const [first, ...rest] = items;
  if (first === undefined) return "";
  const head = `${first.quantity} x ${first.title.replace(/\s+/g, " ").trim()}`;
  return rest.length === 0 ? head : `${head} ${ORDER_LIST_COPY[language].more(rest.length)}`;
}

// A phone search needs three digits, so "55" does not find every Colombian and Mexican number.
const MIN_PHONE_DIGITS = 3;

// The digits typed in a search are found in a phone, however the phone is written. The customers use the same rule.
export function phoneMatches(phone: string, query: string): boolean {
  const digits = query.replace(/\D/g, "");
  return digits.length >= MIN_PHONE_DIGITS && phone.replace(/\D/g, "").includes(digits);
}

// Search reads the number, the customer's name, the phone and the product titles. Accents and case do not count.
// The address and the notes are not searched: they are only read on the order itself.
export function matchesSearch(order: Order, query: string): boolean {
  const needle = searchKey(query.trim());
  if (needle === "") return true;
  const haystacks = [order.number, order.customer.name, ...order.items.map((item) => item.title)];
  if (haystacks.some((text) => searchKey(text).includes(needle))) return true;
  return phoneMatches(order.customer.phone, query);
}

export function searchOrders(orders: readonly Order[], query: string): Order[] {
  return orders.filter((order) => matchesSearch(order, query));
}

// The date of the last visit, kept per store in this browser. Only a date is stored, never customer data.
export interface SeenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const SEEN_PREFIX = "movabrik-orders-seen:";

export function readSeenAt(storage: SeenStorage, storeId: string): string | null {
  const value = storage.getItem(`${SEEN_PREFIX}${storeId}`);
  if (value === null || Number.isNaN(Date.parse(value))) return null;
  return value;
}

export function writeSeenAt(storage: SeenStorage, storeId: string, iso: string): void {
  storage.setItem(`${SEEN_PREFIX}${storeId}`, iso);
}

// Orders placed after the last visit. With no earlier visit, nothing is new yet.
export function newSince(orders: readonly Order[], seenAt: string | null): Order[] {
  if (seenAt === null) return [];
  const since = Date.parse(seenAt);
  return orders.filter((order) => Date.parse(order.createdAt) > since);
}

// Profit of one line, from the unit price and cost stored on the order.
export function lineProfit(item: OrderItem): number {
  return (item.unitPrice - item.unitCost) * item.quantity;
}

// Margin of one order: its stored profit over its stored total. Null when the total is zero.
export function orderMargin(order: Order): number | null {
  return order.total === 0 ? null : order.margin / order.total;
}
