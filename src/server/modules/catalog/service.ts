import type { Product, PublicProduct, Result } from "@/contract";
import { SUPPLIER_CATALOG, suggestPrice } from "@/contract/supplier-catalog";
import type { Database, Queryable } from "@/server/shared/database";
import type { OwnedStoreId } from "@/server/shared/owned-store";
import { fail, ok } from "@/server/shared/result";
import * as repository from "./repository";

export type Catalog = ReturnType<typeof createCatalog>;

export function createCatalog({ db }: { readonly db: Database }) {
  return {
    async list(storeId: OwnedStoreId): Promise<Result<Product[]>> {
      return ok(await repository.listProducts(db, storeId));
    },

    // Adds the supplier products the store does not have yet, each with a suggested price.
    async importAll(storeId: OwnedStoreId): Promise<Result<Product[]>> {
      const products = SUPPLIER_CATALOG.map((item) => ({ ...item, price: suggestPrice(item.cost) }));
      await repository.insertProducts(db, storeId, products);
      return ok(await repository.listProducts(db, storeId));
    },

    async updatePrice(storeId: OwnedStoreId, productId: string, price: number): Promise<Result<Product>> {
      const product = await repository.updatePrice(db, storeId, productId, price);
      return product ? ok(product) : fail("NOT_FOUND");
    },

    listPublic: (storeId: string): Promise<PublicProduct[]> => repository.listPublicProducts(db, storeId),

    // These two take the caller's connection, so they can take part in its transaction.
    listIds: (tx: Queryable, storeId: OwnedStoreId): Promise<string[]> => repository.listProductIds(tx, storeId),
    findSellable: (tx: Queryable, storeId: string, ids: readonly string[]): Promise<Product[]> =>
      repository.findSellable(tx, storeId, ids),
  };
}
