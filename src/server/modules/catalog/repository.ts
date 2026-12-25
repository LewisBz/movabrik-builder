import type { AssetRef, Product, PublicProduct } from "@/contract";
import type { SupplierItem } from "@/contract/supplier-catalog";
import type { Queryable } from "@/server/shared/database";
import type { OwnedStoreId } from "@/server/shared/owned-store";

interface PublicProductRow {
  readonly id: string;
  readonly store_id: string;
  readonly title: string;
  readonly category: string;
  readonly price: number;
  readonly asset_id: AssetRef;
}

interface ProductRow extends PublicProductRow {
  readonly cost: number;
  readonly supplier_ref: string;
}

// Queries for visitors use only these columns, so a cost cannot reach a public answer.
const PUBLIC_COLUMNS = "id, store_id, title, category, price, asset_id";
const COLUMNS = `${PUBLIC_COLUMNS}, cost, supplier_ref`;

function toPublic(row: PublicProductRow): PublicProduct {
  return {
    id: row.id,
    storeId: row.store_id,
    title: row.title,
    category: row.category,
    price: row.price,
    assetId: row.asset_id,
  };
}

function toProduct(row: ProductRow): Product {
  return { ...toPublic(row), cost: row.cost, supplierRef: row.supplier_ref };
}

export async function listProducts(db: Queryable, storeId: OwnedStoreId): Promise<Product[]> {
  const rows = await db.query<ProductRow>(`select ${COLUMNS} from products where store_id = $1 order by sequence`, [storeId]);
  return rows.map(toProduct);
}

export async function listProductIds(db: Queryable, storeId: OwnedStoreId): Promise<string[]> {
  const rows = await db.query<{ id: string }>("select id from products where store_id = $1", [storeId]);
  return rows.map((row) => row.id);
}

// A price of 0 means "not priced yet", so visitors never see that product.
export async function listPublicProducts(db: Queryable, storeId: string): Promise<PublicProduct[]> {
  const rows = await db.query<PublicProductRow>(
    `select ${PUBLIC_COLUMNS} from products where store_id = $1 and price > 0 order by sequence`,
    [storeId],
  );
  return rows.map(toPublic);
}

// Products that can be sold, among the given ids. Read with their cost, to work out the margin of an order.
export async function findSellable(db: Queryable, storeId: string, productIds: readonly string[]): Promise<Product[]> {
  const rows = await db.query<ProductRow>(
    `select ${COLUMNS} from products where store_id = $1 and price > 0 and id = any($2::text[])`,
    [storeId, productIds],
  );
  return rows.map(toProduct);
}

export interface NewProduct extends SupplierItem {
  readonly price: number;
}

// Products the store already imported keep their price.
export async function insertProducts(db: Queryable, storeId: OwnedStoreId, products: readonly NewProduct[]): Promise<void> {
  await db.query(
    `insert into products (store_id, title, category, price, cost, asset_id, supplier_ref)
     select $1, item.title, item.category, item.price, item.cost, item.asset_id, item.supplier_ref
       from rows from (jsonb_to_recordset($2::jsonb)
              as (title text, category text, price int, cost int, "assetId" text, "supplierRef" text))
            with ordinality as item(title, category, price, cost, asset_id, supplier_ref, position)
      order by item.position
     on conflict (store_id, supplier_ref) do nothing`,
    [storeId, JSON.stringify(products)],
  );
}

export async function insertProduct(
  db: Queryable,
  storeId: OwnedStoreId,
  product: Pick<Product, "id" | "title" | "category" | "price" | "cost" | "assetId" | "supplierRef">,
): Promise<Product | null> {
  const [row] = await db.query<ProductRow>(
    `insert into products (id, store_id, title, category, price, cost, asset_id, supplier_ref)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning ${COLUMNS}`,
    [product.id, storeId, product.title, product.category, product.price, product.cost, product.assetId, product.supplierRef],
  );
  return row ? toProduct(row) : null;
}

export async function updatePhoto(db: Queryable, storeId: OwnedStoreId, productId: string, assetId: AssetRef): Promise<Product | null> {
  const [row] = await db.query<ProductRow>(
    `update products set asset_id = $3, updated_at = now() where store_id = $1 and id = $2 returning ${COLUMNS}`,
    [storeId, productId, assetId],
  );
  return row ? toProduct(row) : null;
}

export async function updatePrice(db: Queryable, storeId: OwnedStoreId, productId: string, price: number): Promise<Product | null> {
  const [row] = await db.query<ProductRow>(
    `update products set price = $3, updated_at = now() where store_id = $1 and id = $2 returning ${COLUMNS}`,
    [storeId, productId, price],
  );
  return row ? toProduct(row) : null;
}
