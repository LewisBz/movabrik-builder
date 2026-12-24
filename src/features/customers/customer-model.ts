import { phoneKey, type Currency, type Order, type StoreCustomer } from "@/contract";
import { searchKey } from "@/features/catalog/product-list";
import { phoneMatches, sortNewestFirst } from "@/features/orders/order-model";

// The rules of the customers list: the figures, search, sort and the orders of one customer. Pure functions only, so
// the screen and the tests share one behaviour. Every amount is in minor units, as in orders.

export const CUSTOMER_SORTS = ["latest", "total", "orders"] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];

export function parseSort(raw: string): CustomerSort {
  return CUSTOMER_SORTS.find((candidate) => candidate === raw) ?? "latest";
}

export interface CustomersSummary {
  readonly count: number;
  // Customers who ordered more than once.
  readonly returning: number;
  readonly totalOrdered: number;
}

export function summarizeCustomers(customers: readonly StoreCustomer[]): CustomersSummary {
  return {
    count: customers.length,
    returning: customers.filter((customer) => customer.orderCount > 1).length,
    totalOrdered: customers.reduce((sum, customer) => sum + customer.totalOrdered, 0),
  };
}

// Search reads the name, the city and the phone, as the orders do. The address is only read on the customer's panel.
export function matchesCustomer(customer: StoreCustomer, query: string): boolean {
  const needle = searchKey(query.trim());
  if (needle === "") return true;
  if ([customer.name, customer.city].some((text) => searchKey(text).includes(needle))) return true;
  return phoneMatches(customer.phone, query);
}

export function searchCustomers(customers: readonly StoreCustomer[], query: string): StoreCustomer[] {
  return customers.filter((customer) => matchesCustomer(customer, query));
}

const SORT_KEYS: Readonly<Record<CustomerSort, (customer: StoreCustomer) => number>> = {
  latest: (customer) => Date.parse(customer.lastOrderAt),
  total: (customer) => customer.totalOrdered,
  orders: (customer) => customer.orderCount,
};

// Ties fall back to the latest order, then to the id, so the list is the same on every render.
export function sortCustomers(customers: readonly StoreCustomer[], sort: CustomerSort): StoreCustomer[] {
  const key = SORT_KEYS[sort];
  return [...customers].sort(
    (a, b) =>
      key(b) - key(a) ||
      Date.parse(b.lastOrderAt) - Date.parse(a.lastOrderAt) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

// The orders of one person, newest first. The phone decides who bought, however the number was typed.
export function ordersOf(customer: StoreCustomer, orders: readonly Order[], currency: Currency): Order[] {
  const key = phoneKey(customer.phone, currency);
  return sortNewestFirst(orders.filter((order) => phoneKey(order.customer.phone, currency) === key));
}
