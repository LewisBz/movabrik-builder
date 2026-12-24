import { describe, expect, it } from "vitest";
import {
  CART_VERSION,
  addToCart,
  cartCount,
  cartSummary,
  changeQuantity,
  parseStoredCart,
  quantityOf,
  reconcileCart,
  removeFromCart,
  serializeCart,
  type CartLine,
} from "./cart-model";

const products = [
  { id: "p-1", title: "Amber oud", price: 184000 },
  { id: "p-2", title: "Rose", price: 92000 },
  { id: "p-free", title: "Not priced yet", price: 0 },
];

describe("stored cart format", () => {
  it("round-trips lines with a version and nothing else", () => {
    const lines: CartLine[] = [{ productId: "p-1", quantity: 2 }];
    const text = serializeCart(lines);
    expect(JSON.parse(text)).toEqual({ version: CART_VERSION, lines });
    expect(parseStoredCart(text)).toEqual(lines);
  });

  it("never stores prices, titles or any other field", () => {
    const text = serializeCart([{ productId: "p-1", quantity: 1 }]);
    expect(text).not.toMatch(/price|title|cost|margin/i);
  });

  it("recovers to an empty cart from missing or corrupt data", () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart("")).toEqual([]);
    expect(parseStoredCart("{not json")).toEqual([]);
    expect(parseStoredCart("null")).toEqual([]);
    expect(parseStoredCart(JSON.stringify({ version: 99, lines: [{ productId: "p-1", quantity: 1 }] }))).toEqual([]);
    expect(parseStoredCart(JSON.stringify({ version: CART_VERSION, lines: "many" }))).toEqual([]);
  });

  it("keeps the valid lines of a partly corrupt cart and drops the rest", () => {
    const text = JSON.stringify({
      version: CART_VERSION,
      lines: [
        { productId: "p-1", quantity: 2 },
        { productId: "bad id with spaces", quantity: 1 },
        { productId: "p-2", quantity: 0 },
        { productId: "p-2", quantity: 100 },
        { productId: "p-1", quantity: 5 },
        "garbage",
      ],
    });
    expect(parseStoredCart(text)).toEqual([{ productId: "p-1", quantity: 2 }]);
  });

  it("caps the stored cart at fifty lines", () => {
    const lines = Array.from({ length: 60 }, (_, index) => ({ productId: `p-${index}`, quantity: 1 }));
    expect(parseStoredCart(JSON.stringify({ version: CART_VERSION, lines }))).toHaveLength(50);
  });
});

describe("adding, changing and removing lines", () => {
  it("adds a new line with quantity one and increases an existing one", () => {
    const first = addToCart([], "p-1");
    expect(first).toEqual({ status: "added", lines: [{ productId: "p-1", quantity: 1 }] });
    const second = addToCart(first.lines, "p-1");
    expect(second.status).toBe("updated");
    expect(second.lines).toEqual([{ productId: "p-1", quantity: 2 }]);
  });

  it("never goes above 99 and says so", () => {
    const lines = [{ productId: "p-1", quantity: 99 }];
    expect(addToCart(lines, "p-1")).toEqual({ status: "limit", lines });
  });

  it("refuses a fifty-first line and says the cart is full", () => {
    const lines = Array.from({ length: 50 }, (_, index) => ({ productId: `p-${index}`, quantity: 1 }));
    expect(addToCart(lines, "p-new")).toEqual({ status: "full", lines });
    expect(addToCart(lines, "p-3").status).toBe("updated");
  });

  it("changes quantity by a step, removes a line at zero and stays in 1 to 99", () => {
    const lines = [{ productId: "p-1", quantity: 1 }];
    expect(changeQuantity(lines, "p-1", 1)).toEqual([{ productId: "p-1", quantity: 2 }]);
    expect(changeQuantity(lines, "p-1", -1)).toEqual([]);
    expect(changeQuantity([{ productId: "p-1", quantity: 98 }], "p-1", 5)).toEqual([{ productId: "p-1", quantity: 99 }]);
    expect(changeQuantity(lines, "missing", 1)).toEqual(lines);
  });

  it("removes a line and reads quantities and counts", () => {
    const lines = [
      { productId: "p-1", quantity: 2 },
      { productId: "p-2", quantity: 3 },
    ];
    expect(removeFromCart(lines, "p-1")).toEqual([{ productId: "p-2", quantity: 3 }]);
    expect(quantityOf(lines, "p-2")).toBe(3);
    expect(quantityOf(lines, "nope")).toBe(0);
    expect(cartCount(lines)).toBe(5);
  });
});

describe("reconciling with the store's current products", () => {
  it("drops products that are gone and products without a price, and reports them", () => {
    const lines = [
      { productId: "p-1", quantity: 1 },
      { productId: "gone", quantity: 2 },
      { productId: "p-free", quantity: 1 },
    ];
    expect(reconcileCart(lines, products)).toEqual({ lines: [{ productId: "p-1", quantity: 1 }], removed: ["gone", "p-free"] });
  });

  it("reports nothing removed when every line is still sold", () => {
    const lines = [{ productId: "p-2", quantity: 4 }];
    expect(reconcileCart(lines, products)).toEqual({ lines, removed: [] });
  });
});

describe("totals", () => {
  it("prices every line from the current product, never from the stored cart", () => {
    const lines = [
      { productId: "p-1", quantity: 2 },
      { productId: "p-2", quantity: 3 },
    ];
    const summary = cartSummary(lines, products);
    expect(summary.rows).toEqual([
      { productId: "p-1", title: "Amber oud", unitPrice: 184000, quantity: 2, lineTotal: 368000 },
      { productId: "p-2", title: "Rose", unitPrice: 92000, quantity: 3, lineTotal: 276000 },
    ]);
    expect(summary.subtotal).toBe(644000);
    expect(summary.count).toBe(5);
  });

  it("skips a line whose product is no longer listed instead of inventing a price", () => {
    const summary = cartSummary([{ productId: "gone", quantity: 1 }], products);
    expect(summary).toEqual({ rows: [], subtotal: 0, count: 0 });
  });
});
