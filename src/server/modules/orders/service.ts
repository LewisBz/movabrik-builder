import {
  CreateOrderInputSchema,
  MONEY_MAX_MINOR,
  profit,
  type CreateOrderInput,
  type Currency,
  type Order,
  type OrderItem,
  type OrderReceipt,
  type Product,
  type Result,
} from "@/contract";
import type { Database, Queryable } from "@/server/shared/database";
import type { OwnedStoreId } from "@/server/shared/owned-store";
import { fail, ok } from "@/server/shared/result";
import * as repository from "./repository";

// What orders need to know about the shop they belong to. The stores module answers it.
export interface OpenShop {
  readonly storeId: string;
  readonly currency: Currency;
  readonly whatsappPhone: string | null;
}

export interface OrdersDeps {
  readonly db: Database;
  readonly findOpenShop: (slug: string) => Promise<OpenShop | null>;
  readonly findSellable: (tx: Queryable, storeId: string, productIds: readonly string[]) => Promise<Product[]>;
}

export type Orders = ReturnType<typeof createOrders>;

export function createOrders({ db, findOpenShop, findSellable }: OrdersDeps) {
  return {
    // Prices come from the catalogue. The visitor only says which products and how many.
    async create(input: CreateOrderInput): Promise<Result<OrderReceipt>> {
      const parsed = CreateOrderInputSchema.safeParse(input);
      if (!parsed.success) return fail("VALIDATION");
      const shop = await findOpenShop(parsed.data.slug);
      if (!shop) return fail("NOT_FOUND");

      return db.transact(async (tx) => {
        const products = await findSellable(tx, shop.storeId, parsed.data.items.map((item) => item.productId));
        const priced = priceOrder(parsed.data.items, products);
        if (!priced) return fail("VALIDATION");
        const number = await repository.nextOrderNumber(tx, shop.storeId);
        await repository.insertOrder(tx, { ...priced, number, storeId: shop.storeId, customer: parsed.data.customer });
        return ok({ number, total: priced.total, currency: shop.currency, whatsappPhone: shop.whatsappPhone });
      });
    },

    async list(storeId: OwnedStoreId): Promise<Result<Order[]>> {
      return ok(await repository.listOrders(db, storeId));
    },
  };
}

export interface PricedOrder {
  readonly items: OrderItem[];
  readonly total: number;
  readonly margin: number;
}

// Returns null when a product cannot be sold or an amount leaves the range the contract allows.
export function priceOrder(lines: CreateOrderInput["items"], products: readonly Product[]): PricedOrder | null {
  const byId = new Map(products.map((product) => [product.id, product]));
  const items: OrderItem[] = [];
  let total = 0;
  let margin = 0;
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product) return null;
    items.push({
      productId: product.id,
      title: product.title,
      quantity: line.quantity,
      unitPrice: product.price,
      unitCost: product.cost,
    });
    total += product.price * line.quantity;
    margin += profit(product.price, product.cost) * line.quantity;
  }
  if (total > MONEY_MAX_MINOR || Math.abs(margin) > MONEY_MAX_MINOR) return null;
  return { items, total, margin };
}
