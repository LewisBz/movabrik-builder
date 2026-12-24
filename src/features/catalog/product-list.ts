import { marginRatio, profit } from "@/contract";
import { needsAttention, productState, type ProductState } from "@/features/profit/product-state";
import { profitSummary } from "@/features/profit/profit-summary";

// The product list's rules: what a row holds, how the search matches, the filters, the sort and the address
// that keeps them. Pure functions only, so the screen and the tests share one behaviour.

export interface ProductInput {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly cost: number;
  readonly price: number;
  readonly assetId: string;
}

export interface ProductRow extends ProductInput {
  readonly state: ProductState;
  // Null for an unpriced product: it has no profit or margin to show.
  readonly profit: number | null;
  readonly margin: number | null;
}

export const SORTS = ["name", "name-desc", "price", "price-desc", "profit", "profit-desc", "margin", "margin-desc"] as const;
export type SortKey = (typeof SORTS)[number];

export interface ListQuery {
  readonly q: string;
  // An empty string means every category.
  readonly category: string;
  readonly attention: boolean;
  readonly sort: SortKey;
}

export const DEFAULT_QUERY: ListQuery = { q: "", category: "", attention: false, sort: "name" };

export function toRows(products: readonly ProductInput[]): ProductRow[] {
  return products.map((product) => {
    const priced = product.price > 0;
    return {
      ...product,
      state: productState(product.price, product.cost),
      profit: priced ? profit(product.price, product.cost) : null,
      margin: priced ? marginRatio(product.price, product.cost) : null,
    };
  });
}

// Lower case without accents, so "cafe" finds "Café". Compared on this form only.
export function searchKey(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-US");
}

export function filterRows(rows: readonly ProductRow[], query: ListQuery): ProductRow[] {
  const needle = searchKey(query.q.trim());
  return rows.filter((row) => {
    if (query.category !== "" && row.category !== query.category) return false;
    if (query.attention && !needsAttention(row.state)) return false;
    if (needle === "") return true;
    return searchKey(row.title).includes(needle) || searchKey(row.category).includes(needle);
  });
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

// Ties fall back to the name and then the id, so the order is the same on every render. A product without a
// price has no value to sort by, so it goes last in both directions of the value sorts.
function compareNames(a: ProductRow, b: ProductRow): number {
  return collator.compare(a.title, b.title) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function sortRows(rows: readonly ProductRow[], sort: SortKey): ProductRow[] {
  const copy = [...rows];
  if (sort === "name" || sort === "name-desc") {
    const direction = sort === "name" ? 1 : -1;
    return copy.sort((a, b) => direction * compareNames(a, b));
  }
  const field = sort.startsWith("price") ? "price" : sort.startsWith("profit") ? "profit" : "margin";
  const direction = sort.endsWith("-desc") ? -1 : 1;
  return copy.sort((a, b) => {
    const left = valueOf(a, field);
    const right = valueOf(b, field);
    if (left === null && right === null) return compareNames(a, b);
    if (left === null) return 1;
    if (right === null) return -1;
    return direction * (left - right) || compareNames(a, b);
  });
}

function valueOf(row: ProductRow, field: "price" | "profit" | "margin"): number | null {
  if (field === "price") return row.price > 0 ? row.price : null;
  return row[field];
}

export function listView(rows: readonly ProductRow[], query: ListQuery): ProductRow[] {
  return sortRows(filterRows(rows, query), query.sort);
}

export interface CatalogueSummary {
  readonly count: number;
  readonly attention: number;
  // Average margin of the priced products, or null when none is priced.
  readonly averageMargin: number | null;
}

export function summarize(rows: readonly ProductRow[]): CatalogueSummary {
  return {
    count: rows.length,
    attention: rows.filter((row) => needsAttention(row.state)).length,
    averageMargin: profitSummary(rows).averageMargin,
  };
}

export function categoriesOf(rows: readonly ProductRow[]): string[] {
  return [...new Set(rows.map((row) => row.category))].sort((a, b) => collator.compare(a, b));
}

export function parseListQuery(params: { get(name: string): string | null }): ListQuery {
  const sort = params.get("sort");
  return {
    q: (params.get("q") ?? "").trim(),
    category: params.get("category") ?? "",
    attention: params.get("attention") === "1",
    sort: SORTS.find((candidate) => candidate === sort) ?? DEFAULT_QUERY.sort,
  };
}

// Only what differs from the default is written, so the plain page keeps a clean address.
export function listQueryParams(query: ListQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q.trim() !== "") params.set("q", query.q.trim());
  if (query.category !== "") params.set("category", query.category);
  if (query.sort !== DEFAULT_QUERY.sort) params.set("sort", query.sort);
  if (query.attention) params.set("attention", "1");
  return params;
}
