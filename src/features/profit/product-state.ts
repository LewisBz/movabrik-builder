// How a product's price stands against its cost. The state is also written out in words on screen, so colour is
// never the only signal.
export type ProductState = "unpriced" | "loss" | "at-cost" | "healthy";

export function productState(price: number, cost: number): ProductState {
  if (price === 0) return "unpriced";
  if (price < cost) return "loss";
  if (price === cost) return "at-cost";
  return "healthy";
}

// A product needs attention when it is not for sale yet, or when a sale would not cover its cost.
export function needsAttention(state: ProductState): boolean {
  return state !== "healthy";
}
