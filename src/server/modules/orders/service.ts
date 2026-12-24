import {
  MONEY_MAX_MINOR,
  phoneKey,
  profit,
  type CreateOrderInput,
  type Currency,
  type Order,
  type OrderItem,
  type OrderReceipt,
  type Product,
  type Result,
  type StoreCustomer,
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
  readonly findSellable: (tx: Queryable, storeId: string, productIds: readonly string[]) => Promise<Product[]>;
}

export type Orders = ReturnType<typeof createOrders>;

export function createOrders({ db, findSellable }: OrdersDeps) {
  return {
    // Prices come from the catalogue. The visitor only says which products and how many.
    async create(shop: OpenShop, { requestId, items, customer }: CreateOrderInput): Promise<Result<OrderReceipt>> {
      const { storeId, currency, whatsappPhone } = shop;
      const receipt = (order: Pick<Order, "number" | "total">): Result<OrderReceipt> =>
        ok({ number: order.number, total: order.total, currency, whatsappPhone });

      const earlier = await repository.findByRequest(db, storeId, requestId);
      if (earlier) return receipt(earlier);
      const created = await db.transact(async (tx) => {
        const products = await findSellable(tx, storeId, items.map((item) => item.productId));
        const priced = priceOrder(items, products);
        if (!priced) return fail("VALIDATION");
        const number = await repository.nextOrderNumber(tx, storeId);
        const customerId = await repository.findOrAddCustomer(tx, storeId, phoneKey(customer.phone, currency));
        const stored = await repository.insertOrder(tx, { ...priced, number, storeId, customer, customerId, requestId });
        return stored ? receipt({ number, total: priced.total }) : fail("CONFLICT");
      });
      if (created.ok || created.error.code !== "CONFLICT") return created;
      // The same order arrived twice at the same moment and the other one was stored.
      const winner = await repository.findByRequest(db, storeId, requestId);
      return winner ? receipt(winner) : created;
    },

    async list(storeId: OwnedStoreId): Promise<Result<Order[]>> {
      return ok(await repository.listOrders(db, storeId));
    },

    async listCustomers(storeId: OwnedStoreId): Promise<Result<StoreCustomer[]>> {
      return ok(await repository.listCustomers(db, storeId));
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
