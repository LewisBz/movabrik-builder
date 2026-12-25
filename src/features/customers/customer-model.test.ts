import { describe, expect, it } from "vitest";
import type { Order, StoreCustomer } from "@/contract";
import { CUSTOMER_SORTS, ordersOf, parseSort, searchCustomers, sortCustomers, summarizeCustomers } from "./customer-model";

function customer(overrides: Partial<StoreCustomer> & { readonly id: string }): StoreCustomer {
  return {
    name: "Ana Pérez",
    phone: "3001234567",
    address: "Calle 10 # 5-20",
    city: "Bogotá",
    orderCount: 1,
    totalOrdered: 100_000,
    lastOrderAt: "2026-12-24T10:00:00.000Z",
    ...overrides,
  };
}

function order(overrides: Partial<Order> & { readonly id: string; readonly createdAt: string }): Order {
  return {
    number: "ORD-000001",
    storeId: "store-1",
    items: [{ productId: "p1", title: "Amber oud 50 ml", quantity: 2, unitPrice: 147_200, unitCost: 92_000 }],
    total: 294_400,
    margin: 110_400,
    customer: { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "" },
    status: "NEW",
    ...overrides,
  };
}

const ids = (items: readonly { readonly id: string }[]) => items.map((item) => item.id);

describe("summary", () => {
  it("counts the customers, the returning ones and the total ordered", () => {
    const customers = [
      customer({ id: "a", orderCount: 3, totalOrdered: 500_000 }),
      customer({ id: "b", orderCount: 1, totalOrdered: 120_000 }),
      customer({ id: "c", orderCount: 2, totalOrdered: 80_000 }),
    ];
    expect(summarizeCustomers(customers)).toEqual({ count: 3, returning: 2, totalOrdered: 700_000 });
  });

  it("is empty for a store without customers", () => {
    expect(summarizeCustomers([])).toEqual({ count: 0, returning: 0, totalOrdered: 0 });
  });

  it("does not count one order as returning", () => {
    expect(summarizeCustomers([customer({ id: "a", orderCount: 1 })]).returning).toBe(0);
  });
});

describe("search", () => {
  const people = [
    customer({ id: "ana", name: "Ana Pérez", city: "Bogotá", phone: "3001234567" }),
    customer({ id: "luis", name: "Luis Gómez", city: "Medellín", phone: "3109876543" }),
  ];

  it("ignores accents and case in the name and the city", () => {
    expect(ids(searchCustomers(people, "perez"))).toEqual(["ana"]);
    expect(ids(searchCustomers(people, "PÉREZ"))).toEqual(["ana"]);
    expect(ids(searchCustomers(people, "medellin"))).toEqual(["luis"]);
    expect(ids(searchCustomers(people, "bogota"))).toEqual(["ana"]);
  });

  it("finds a customer by the digits of the phone, however they are written", () => {
    expect(ids(searchCustomers(people, "300 123"))).toEqual(["ana"]);
    expect(ids(searchCustomers(people, "310-98"))).toEqual(["luis"]);
  });

  it("needs three digits to match a phone, so two digits find nothing", () => {
    expect(searchCustomers(people, "30")).toEqual([]);
  });

  it("does not search the address", () => {
    expect(searchCustomers(people, "Calle")).toEqual([]);
  });

  it("returns every customer for an empty search and nothing for an unknown one", () => {
    expect(searchCustomers(people, "   ")).toHaveLength(2);
    expect(searchCustomers(people, "zebra")).toEqual([]);
  });
});

describe("sort", () => {
  // Two pairs tie: c-1 and c-2 share the latest order, c-1 and c-3 share the total.
  const customers = [
    customer({ id: "c-2", lastOrderAt: "2026-12-24T12:00:00.000Z", totalOrdered: 100, orderCount: 1 }),
    customer({ id: "c-1", lastOrderAt: "2026-12-24T12:00:00.000Z", totalOrdered: 300, orderCount: 2 }),
    customer({ id: "c-3", lastOrderAt: "2026-12-24T09:00:00.000Z", totalOrdered: 300, orderCount: 2 }),
    customer({ id: "c-4", lastOrderAt: "2026-12-20T09:00:00.000Z", totalOrdered: 50, orderCount: 3 }),
  ];

  it("lists the latest buyer first by default, and breaks a tie by the id", () => {
    expect(parseSort("unknown")).toBe("latest");
    expect(ids(sortCustomers(customers, "latest"))).toEqual(["c-1", "c-2", "c-3", "c-4"]);
  });

  it("lists the most ordered first, then the latest order, then the id", () => {
    expect(ids(sortCustomers(customers, "total"))).toEqual(["c-1", "c-3", "c-2", "c-4"]);
  });

  it("lists the most orders first, then the latest order, then the id", () => {
    expect(ids(sortCustomers(customers, "orders"))).toEqual(["c-4", "c-1", "c-3", "c-2"]);
  });

  it("does not change the list it was given", () => {
    const before = ids(customers);
    sortCustomers(customers, "total");
    expect(ids(customers)).toEqual(before);
  });

  it("knows the three sorts of the screen", () => {
    expect(CUSTOMER_SORTS).toEqual(["latest", "total", "orders"]);
    expect(parseSort("total")).toBe("total");
  });
});

describe("orders of a customer", () => {
  const buyer = (phone: string) => ({ name: "Ana Pérez", phone, address: "Calle 10 # 5-20", city: "Bogotá", notes: "" });
  const orders = [
    order({ id: "o-1", createdAt: "2026-12-20T10:00:00.000Z", customer: buyer("+57 300 123 4567") }),
    order({ id: "o-2", createdAt: "2026-12-24T10:00:00.000Z", customer: buyer("3001234567") }),
    order({ id: "o-3", createdAt: "2026-12-23T10:00:00.000Z", customer: buyer("3109876543") }),
    order({ id: "o-4", createdAt: "2026-12-22T10:00:00.000Z", customer: buyer("300 123 4567") }),
  ];

  it("finds the orders of a customer in any written form of the phone, newest first", () => {
    expect(ids(ordersOf(customer({ id: "ana", phone: "3001234567" }), orders, "COP"))).toEqual(["o-2", "o-4", "o-1"]);
    expect(ids(ordersOf(customer({ id: "ana", phone: "+57 300 123 4567" }), orders, "COP"))).toEqual(["o-2", "o-4", "o-1"]);
  });

  it("finds nothing for a customer without orders in the list", () => {
    expect(ordersOf(customer({ id: "zoe", phone: "3005550000" }), orders, "COP")).toEqual([]);
  });
});
