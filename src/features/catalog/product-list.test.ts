import { describe, expect, it } from "vitest";
import {
  DEFAULT_QUERY,
  categoriesOf,
  filterRows,
  listQueryParams,
  parseListQuery,
  searchKey,
  sortRows,
  summarize,
  toRows,
  type ListQuery,
  type ProductInput,
  type ProductRow,
} from "./product-list";

function input(id: string, title: string, cost: number, price: number, category = "Perfume"): ProductInput {
  return { id, title, category, cost, price, assetId: "perfume-dark-01" };
}

const catalogue: ProductRow[] = toRows([
  input("p1", "Amber oud 50 ml", 92_000, 147_200, "Perfume"),
  input("p2", "Linen shirt", 58_000, 0, "Shirts"),
  input("p3", "Denim jacket", 96_000, 90_000, "Outerwear"),
  input("p4", "Brass floor lamp", 124_000, 124_000, "Lighting"),
  input("p5", "Ceramic dish set", 64_000, 102_400, "Kitchen"),
  input("p6", "Citrus veil 50 ml", 71_000, 113_600, "Perfume"),
  input("p7", "Velvet rose 100 ml", 118_000, 0, "Perfume"),
]);

function ids(rows: readonly ProductRow[]): string[] {
  return rows.map((row) => row.id);
}

function query(overrides: Partial<ListQuery>): ListQuery {
  return { ...DEFAULT_QUERY, ...overrides };
}

describe("toRows", () => {
  it("computes state, profit and margin from the contract helpers", () => {
    const [first] = toRows([input("a", "A", 100, 160)]);
    expect(first).toMatchObject({ state: "healthy", profit: 60, margin: 0.375 });
  });

  it("gives unpriced products no profit and no margin", () => {
    const [row] = toRows([input("a", "A", 100, 0)]);
    expect(row).toMatchObject({ state: "unpriced", profit: null, margin: null });
  });

  it("reports a sale below cost as a loss with a negative profit", () => {
    const [row] = toRows([input("a", "A", 120, 100)]);
    expect(row).toMatchObject({ state: "loss", profit: -20 });
  });
});

describe("searchKey and search", () => {
  it("ignores accents and case", () => {
    expect(searchKey("Pérfume")).toBe(searchKey("perfume"));
    expect(searchKey("ÉLÉGANT")).toBe("elegant");
    expect(searchKey("Niño")).toBe("nino");
  });

  it("matches the title and the category, whatever the accents", () => {
    expect(ids(filterRows(catalogue, query({ q: "OUD" })))).toEqual(["p1"]);
    expect(ids(filterRows(catalogue, query({ q: "kitchen" })))).toEqual(["p5"]);
  });

  it("matches a search typed without accents against accented text", () => {
    const rows = toRows([input("x", "Café para llevar", 10, 20, "Bebidas")]);
    expect(ids(filterRows(rows, query({ q: "cafe" })))).toEqual(["x"]);
  });

  it("ignores spaces around the search text, and an empty search shows everything", () => {
    expect(filterRows(catalogue, query({ q: "   " }))).toHaveLength(catalogue.length);
    expect(ids(filterRows(catalogue, query({ q: "  linen  " })))).toEqual(["p2"]);
  });

  it("returns nothing for a search that matches no product", () => {
    expect(filterRows(catalogue, query({ q: "zzz" }))).toEqual([]);
  });
});

describe("filters", () => {
  it("keeps one category", () => {
    expect(ids(filterRows(catalogue, query({ category: "Perfume" })))).toEqual(["p1", "p6", "p7"]);
  });

  it("keeps only the products that need attention: no price, or not above cost", () => {
    expect(ids(filterRows(catalogue, query({ attention: true })))).toEqual(["p2", "p3", "p4", "p7"]);
  });

  it("combines search, category and attention", () => {
    expect(ids(filterRows(catalogue, query({ q: "rose", category: "Perfume", attention: true })))).toEqual(["p7"]);
    expect(filterRows(catalogue, query({ q: "rose", category: "Shirts" }))).toEqual([]);
  });
});

describe("sortRows", () => {
  it("sorts by name, A to Z and Z to A, ignoring accents and case", () => {
    const rows = toRows([input("b", "banana", 1, 2), input("a", "Árbol", 1, 2), input("c", "cherry", 1, 2)]);
    expect(ids(sortRows(rows, "name"))).toEqual(["a", "b", "c"]);
    expect(ids(sortRows(rows, "name-desc"))).toEqual(["c", "b", "a"]);
  });

  it("sorts names with numbers the way people read them", () => {
    const rows = toRows([input("a", "Set 10", 1, 2), input("b", "Set 9", 1, 2)]);
    expect(ids(sortRows(rows, "name"))).toEqual(["b", "a"]);
  });

  it("puts unpriced products last in every price, profit and margin order", () => {
    for (const sort of ["price", "price-desc", "profit", "profit-desc", "margin", "margin-desc"] as const) {
      const ordered = ids(sortRows(catalogue, sort));
      expect(ordered.slice(-2).sort()).toEqual(["p2", "p7"]);
    }
  });

  it("sorts priced products by price, profit and margin in both directions", () => {
    const priced = catalogue.filter((row) => row.price > 0);
    expect(ids(sortRows(priced, "price"))).toEqual(["p3", "p5", "p6", "p4", "p1"]);
    expect(sortRows(priced, "price").map((row) => row.price)).toEqual([90_000, 113_600, 124_000, 102_400, 147_200].sort((a, b) => a - b));
    expect(sortRows(priced, "price-desc").map((row) => row.price)).toEqual([147_200, 124_000, 113_600, 102_400, 90_000]);
    expect(sortRows(priced, "profit").map((row) => row.profit)).toEqual([-6_000, 0, 38_400, 42_600, 55_200]);
    expect(sortRows(priced, "profit-desc").map((row) => row.profit)).toEqual([55_200, 42_600, 38_400, 0, -6_000]);
    expect(sortRows(priced, "margin-desc")[0]?.id).toBe("p1");
    expect(sortRows(priced, "margin")[0]?.id).toBe("p3");
  });

  it("breaks ties by name, then by id, so the order never changes between renders", () => {
    const rows = toRows([
      input("z", "Same", 100, 200),
      input("y", "Same", 100, 200),
      input("x", "Alpha", 100, 200),
    ]);
    expect(ids(sortRows(rows, "price"))).toEqual(["x", "y", "z"]);
    expect(ids(sortRows(rows, "price-desc"))).toEqual(["x", "y", "z"]);
    expect(ids(sortRows(rows, "margin"))).toEqual(["x", "y", "z"]);
  });

  it("does not change the rows it is given", () => {
    const copy = [...catalogue];
    sortRows(catalogue, "name-desc");
    expect(catalogue).toEqual(copy);
  });

  it("keeps every product when all rows are unpriced", () => {
    const rows = toRows([input("a", "A", 5, 0), input("b", "B", 5, 0)]);
    expect(ids(sortRows(rows, "margin-desc"))).toEqual(["a", "b"]);
  });
});

describe("summarize", () => {
  it("counts products, averages the priced margins and counts the ones that need attention", () => {
    const summary = summarize(catalogue);
    expect(summary.count).toBe(7);
    expect(summary.attention).toBe(4);
    // Five priced products: total profit over total price. Unpriced ones are left out.
    const expected = (55_200 - 6_000 + 0 + 38_400 + 42_600) / (147_200 + 90_000 + 124_000 + 102_400 + 113_600);
    expect(summary.averageMargin).toBeCloseTo(expected, 10);
  });

  it("has no average when no product is priced", () => {
    const summary = summarize(toRows([input("a", "A", 5, 0)]));
    expect(summary).toEqual({ count: 1, attention: 1, averageMargin: null });
  });

  it("is zero for an empty catalogue", () => {
    expect(summarize([])).toEqual({ count: 0, attention: 0, averageMargin: null });
  });
});

describe("categoriesOf", () => {
  it("lists each category once, sorted", () => {
    expect(categoriesOf(catalogue)).toEqual(["Kitchen", "Lighting", "Outerwear", "Perfume", "Shirts"]);
  });
});

describe("URL state", () => {
  it("reads nothing as the default query", () => {
    expect(parseListQuery(new URLSearchParams())).toEqual(DEFAULT_QUERY);
  });

  it("reads every field and falls back to the default for an unknown sort", () => {
    const params = new URLSearchParams("q=rose&category=Perfume&attention=1&sort=margin-desc");
    expect(parseListQuery(params)).toEqual({ q: "rose", category: "Perfume", attention: true, sort: "margin-desc" });
    expect(parseListQuery(new URLSearchParams("sort=DROP%20TABLE")).sort).toBe("name");
  });

  it("leaves out defaults, so the plain page has a clean address", () => {
    expect(listQueryParams(DEFAULT_QUERY).toString()).toBe("");
    expect(listQueryParams(query({ attention: true, sort: "price" })).toString()).toBe("sort=price&attention=1");
  });

  it("round-trips a query through the address", () => {
    const original = query({ q: "Árbol & co", category: "Home decor", attention: true, sort: "profit" });
    expect(parseListQuery(listQueryParams(original))).toEqual(original);
  });

  it("trims a search that was typed with spaces", () => {
    expect(parseListQuery(new URLSearchParams("q=%20%20rose%20"))).toMatchObject({ q: "rose" });
  });
});
