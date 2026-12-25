import { randomUUID } from "node:crypto";
import { isPhotoId, type AssetRef, type CreateProductInput, type Product, type PublicProduct, type Result } from "@/contract";
import { SUPPLIER_CATALOG, suggestPrice } from "@/contract/supplier-catalog";
import type { Database, Queryable } from "@/server/shared/database";
import type { OwnedStoreId } from "@/server/shared/owned-store";
import { fail, ok } from "@/server/shared/result";
import * as repository from "./repository";

export type Catalog = ReturnType<typeof createCatalog>;

export interface CatalogDeps {
  readonly db: Database;
  // Whether a photo belongs to the store. The photos module answers it.
  readonly hasPhoto: (db: Queryable, storeId: OwnedStoreId, photoId: string) => Promise<boolean>;
}

export function createCatalog({ db, hasPhoto }: CatalogDeps) {
  const canShow = async (storeId: OwnedStoreId, assetId: AssetRef) => !isPhotoId(assetId) || hasPhoto(db, storeId, assetId);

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

    // A product of the merchant's own. Its reference is its id, so it never meets one of the supplier's.
    async create(storeId: OwnedStoreId, input: Omit<CreateProductInput, "storeId">): Promise<Result<Product>> {
      if (!(await canShow(storeId, input.assetId))) return fail("VALIDATION");
      const id = randomUUID();
      const product = await repository.insertProduct(db, storeId, { ...input, id, supplierRef: `own:${id}` });
      return product ? ok(product) : fail("UNKNOWN");
    },

    async updatePhoto(storeId: OwnedStoreId, productId: string, assetId: AssetRef): Promise<Result<Product>> {
      if (!(await canShow(storeId, assetId))) return fail("VALIDATION");
      const product = await repository.updatePhoto(db, storeId, productId, assetId);
      return product ? ok(product) : fail("NOT_FOUND");
    },

    listPublic: (storeId: string): Promise<PublicProduct[]> => repository.listPublicProducts(db, storeId),

    // These two take the caller's connection, so they can take part in its transaction.
    listIds: (tx: Queryable, storeId: OwnedStoreId): Promise<string[]> => repository.listProductIds(tx, storeId),
    findSellable: (tx: Queryable, storeId: string, ids: readonly string[]): Promise<Product[]> =>
      repository.findSellable(tx, storeId, ids),
  };
}
