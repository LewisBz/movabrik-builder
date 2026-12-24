import { describe, expect, it } from "vitest";
import type { Order } from "@/contract";
import {
  PAGE_SIZE,
  PERIODS,
  inPeriod,
  lineProfit,
  orderMargin,
  itemsSummary,
  matchesSearch,
  newSince,
  pageOf,
  parsePeriod,
  periodStart,
  readSeenAt,
  searchOrders,
  sortNewestFirst,
  summarize,
  summarizeFor,
  writeSeenAt,
} from "./order-model";

// Dates use the local constructor, so the expectations hold in every time zone.
const NOW = new Date(2026, 11, 24, 15, 0, 0, 0);

function order(overrides: Partial<Order> & { readonly id: string; readonly createdAt: string }): Order {
  return {
    number: "ORD-000001",
    storeId: "store-1",
    items: [{ productId: "p1", title: "Amber oud 50 ml", quantity: 2, unitPrice: 147_200, unitCost: 92_000 }],
    total: 294_400,
    margin: 110_400,
    customer: { name: "María Pérez", phone: "300 123 4567", address: "Calle 10 # 5-20", city: "Medellín", notes: "" },
    status: "NEW",
    ...overrides,
  };
}

describe("periods", () => {
  it("reads the period from the address and falls back to all", () => {
    expect(PERIODS).toEqual(["today", "7d", "30d", "all"]);
    expect(parsePeriod("7d")).toBe("7d");
    expect(parsePeriod("yesterday")).toBe("all");
    expect(parsePeriod(null)).toBe("all");
  });

  it("starts today at local midnight, and 7 and 30 days count today as the first day", () => {
    expect(periodStart("today", NOW)).toEqual(new Date(2026, 11, 24));
    expect(periodStart("7d", NOW)).toEqual(new Date(2026, 11, 18));
    expect(periodStart("30d", NOW)).toEqual(new Date(2026, 10, 25));
    expect(periodStart("all", NOW)).toBeNull();
  });

  it("puts an order from just before midnight outside today and one at midnight inside", () => {
    const justBefore = order({ id: "a", createdAt: new Date(2026, 11, 23, 23, 59, 59, 999).toISOString() });
    const atMidnight = order({ id: "b", createdAt: new Date(2026, 11, 24, 0, 0, 0, 0).toISOString() });
    expect(inPeriod(justBefore, "today", NOW)).toBe(false);
    expect(inPeriod(atMidnight, "today", NOW)).toBe(true);
    expect(inPeriod(justBefore, "7d", NOW)).toBe(true);
    expect(inPeriod(justBefore, "all", NOW)).toBe(true);
  });
});

describe("summary", () => {
  it("adds sales and profit from the stored order, and divides profit by sales for the average margin", () => {
    const orders = [
      order({ id: "a", createdAt: "2026-12-24T10:00:00.000Z", total: 100_000, margin: 40_000 }),
      order({ id: "b", createdAt: "2026-12-24T11:00:00.000Z", total: 300_000, margin: 30_000 }),
    ];
    expect(summarize(orders)).toEqual({ count: 2, sales: 400_000, profit: 70_000, averageMargin: 0.175 });
  });

  it("has no average margin without sales", () => {
    expect(summarize([])).toEqual({ count: 0, sales: 0, profit: 0, averageMargin: null });
  });

  it("keeps a loss in the profit and the margin", () => {
    expect(summarize([order({ id: "a", createdAt: "2026-12-24T10:00:00.000Z", total: 100_000, margin: -20_000 })]).averageMargin).toBe(-0.2);
  });

  it("summarizes only the chosen period", () => {
    const orders = [
      order({ id: "today", createdAt: new Date(2026, 11, 24, 9).toISOString(), total: 100_000, margin: 10_000 }),
      order({ id: "old", createdAt: new Date(2026, 10, 1, 9).toISOString(), total: 900_000, margin: 90_000 }),
    ];
    expect(summarizeFor(orders, "today", NOW).count).toBe(1);
    expect(summarizeFor(orders, "30d", NOW).sales).toBe(100_000);
    expect(summarizeFor(orders, "all", NOW).sales).toBe(1_000_000);
  });
});

describe("list order and pages", () => {
  it("sorts newest first and breaks ties by id, so the order is the same on every render", () => {
    const orders = [
      order({ id: "b", createdAt: "2026-12-24T10:00:00.000Z" }),
      order({ id: "a", createdAt: "2026-12-24T10:00:00.000Z" }),
      order({ id: "c", createdAt: "2026-12-25T10:00:00.000Z" }),
    ];
    expect(sortNewestFirst(orders).map((item) => item.id)).toEqual(["c", "a", "b"]);
  });

  it("shows the first page and reports whether more remain", () => {
    const orders = Array.from({ length: 120 }, (_, index) => order({ id: `o${index}`, createdAt: "2026-12-24T10:00:00.000Z" }));
    expect(PAGE_SIZE).toBe(50);
    expect(pageOf(orders, 1).length).toBe(50);
    expect(pageOf(orders, 3).length).toBe(120);
    expect(pageOf(orders, 3)).toEqual(orders);
  });
});

describe("items in short", () => {
  it("shows the first line and how many more lines follow", () => {
    const first = { productId: "p1", title: "Amber oud 50 ml", quantity: 2, unitPrice: 1, unitCost: 0 };
    expect(itemsSummary([first])).toBe("2 x Amber oud 50 ml");
    expect(itemsSummary([first, { ...first, productId: "p2" }])).toBe("2 x Amber oud 50 ml + 1 more");
    expect(itemsSummary([first, first, first])).toBe("2 x Amber oud 50 ml + 2 more");
  });

  it("collapses line breaks in a product title", () => {
    const item = { productId: "p1", title: "Amber\n  oud", quantity: 1, unitPrice: 1, unitCost: 0 };
    expect(itemsSummary([item])).toBe("1 x Amber oud");
  });
});

describe("search", () => {
  const orders = [
    order({ id: "a", number: "ORD-000012", createdAt: "2026-12-24T10:00:00.000Z" }),
    order({
      id: "b",
      createdAt: "2026-12-24T09:00:00.000Z",
      customer: { name: "Juan Gómez", phone: "+52 55 1234 5678", address: "Av. Reforma 1", city: "CDMX", notes: "" },
      items: [{ productId: "p9", title: "Citrus veil", quantity: 1, unitPrice: 1, unitCost: 0 }],
    }),
  ];

  it("finds an order by number, customer, product and phone", () => {
    expect(searchOrders(orders, "12").map((item) => item.id)).toEqual(["a"]);
    expect(searchOrders(orders, "gomez").map((item) => item.id)).toEqual(["b"]);
    expect(searchOrders(orders, "CITRUS").map((item) => item.id)).toEqual(["b"]);
    expect(searchOrders(orders, "300 123").map((item) => item.id)).toEqual(["a"]);
    expect(searchOrders(orders, "55 1234").map((item) => item.id)).toEqual(["b"]);
  });

  it("ignores accents on both sides", () => {
    expect(matchesSearch(orders[0]!, "maria")).toBe(true);
    expect(searchOrders(orders, "MÁRÍA").map((item) => item.id)).toEqual(["a"]);
  });

  it("returns every order for an empty search and nothing for an unknown one", () => {
    expect(searchOrders(orders, "   ")).toHaveLength(2);
    expect(searchOrders(orders, "zebra")).toEqual([]);
  });

  it("does not search the address, which is not in the list", () => {
    expect(searchOrders(orders, "Reforma")).toEqual([]);
  });

  it("does not treat a one or two digit search as a phone match", () => {
    expect(searchOrders(orders, "55")).toEqual([]);
  });
});

describe("new orders since the last visit", () => {
  const seen = "2026-12-24T10:00:00.000Z";
  const older = order({ id: "old", createdAt: "2026-12-24T09:00:00.000Z" });
  const same = order({ id: "same", createdAt: seen });
  const newer = order({ id: "new", createdAt: "2026-12-24T10:05:00.000Z" });

  it("marks nothing when there was no earlier visit", () => {
    expect(newSince([older, newer], null)).toEqual([]);
  });

  it("marks only orders placed after the last visit", () => {
    expect(newSince([older, same, newer], seen).map((item) => item.id)).toEqual(["new"]);
  });

  it("keeps a single date per store in this browser, and ignores a broken value", () => {
    const storage = memoryStorage();
    writeSeenAt(storage, "store-1", seen);
    expect(readSeenAt(storage, "store-1")).toBe(seen);
    expect(readSeenAt(storage, "store-2")).toBeNull();
    storage.setItem("movabrik-orders-seen:store-1", "not a date");
    expect(readSeenAt(storage, "store-1")).toBeNull();
  });

  it("stores no customer data with the date", () => {
    const storage = memoryStorage();
    writeSeenAt(storage, "store-1", seen);
    const stored = storage.getItem("movabrik-orders-seen:store-1") ?? "";
    expect(stored).not.toMatch(/Pérez|300|@/);
  });
});

function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("line and order profit", () => {
  it("takes the profit of each line from the unit price and cost stored on the order", () => {
    const item = { productId: "p1", title: "Amber oud", quantity: 3, unitPrice: 147_200, unitCost: 92_000 };
    expect(lineProfit(item)).toBe(165_600);
  });

  it("gives the order margin from its stored profit and total, or nothing for a zero total", () => {
    expect(orderMargin(order({ id: "a", createdAt: "2026-12-24T10:00:00.000Z", total: 200_000, margin: 50_000 }))).toBe(0.25);
    expect(orderMargin(order({ id: "b", createdAt: "2026-12-24T10:00:00.000Z", total: 0, margin: 0 }))).toBeNull();
  });
});
