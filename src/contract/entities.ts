import { z } from "zod";
import { CURRENCIES } from "./catalogs";
import { LIMITS, MAX_ORDER_LINES, QUANTITY_RANGE } from "./limits";
import { assetRefSchema } from "./photo-schemas";
import { idSchema, moneySchema, signedMoneySchema, SLUG_PATTERN, textSchema, whatsappPhoneSchema } from "./primitives";
import { StoreSnapshotSchema } from "./snapshot";

const isoDateSchema = z.iso.datetime();

export const StoreSchema = z.strictObject({
  id: idSchema,
  slug: z.string().min(LIMITS.slug.min).max(LIMITS.slug.max).regex(SLUG_PATTERN),
  name: textSchema(LIMITS.storeName),
  currency: z.enum(CURRENCIES),
  whatsappPhone: whatsappPhoneSchema.nullable(),
  draftRevId: idSchema,
  publishedRevId: idSchema.nullable(),
});

export const PublicStoreSchema = z.strictObject({
  slug: StoreSchema.shape.slug,
  name: StoreSchema.shape.name,
  currency: StoreSchema.shape.currency,
  whatsappPhone: StoreSchema.shape.whatsappPhone,
});

export const StoreRevisionSchema = z.strictObject({
  id: idSchema,
  storeId: idSchema,
  parentRevId: idSchema.nullable(),
  authorType: z.enum(["AI", "MANUAL"]),
  message: textSchema(LIMITS.revisionMessage),
  diffSummary: textSchema(LIMITS.diffSummary),
  snapshot: StoreSnapshotSchema,
  createdAt: isoDateSchema,
});

export const ProductSchema = z.strictObject({
  id: idSchema,
  storeId: idSchema,
  title: textSchema(LIMITS.productTitle),
  category: textSchema(LIMITS.category),
  price: moneySchema,
  cost: moneySchema,
  assetId: assetRefSchema,
  supplierRef: textSchema(LIMITS.supplierRef),
});

export const PublicProductSchema = z.strictObject({
  id: idSchema,
  storeId: idSchema,
  title: ProductSchema.shape.title,
  category: ProductSchema.shape.category,
  price: ProductSchema.shape.price,
  assetId: ProductSchema.shape.assetId,
});

export type Store = z.infer<typeof StoreSchema>;
export type PublicStore = z.infer<typeof PublicStoreSchema>;
export type StoreRevision = z.infer<typeof StoreRevisionSchema>;
export type Product = z.infer<typeof ProductSchema>;
export type PublicProduct = z.infer<typeof PublicProductSchema>;

export function toPublicProduct(product: Product): PublicProduct {
  return {
    id: product.id,
    storeId: product.storeId,
    title: product.title,
    category: product.category,
    price: product.price,
    assetId: product.assetId,
  };
}

export const CustomerSchema = z.strictObject({
  name: textSchema(LIMITS.customerName),
  phone: textSchema(LIMITS.customerPhone),
  address: textSchema(LIMITS.address),
  city: textSchema(LIMITS.city),
  notes: z.string().trim().max(LIMITS.notes.max),
});

export const OrderItemSchema = z.strictObject({
  productId: idSchema,
  title: textSchema(LIMITS.productTitle),
  quantity: z.number().int().min(QUANTITY_RANGE.min).max(QUANTITY_RANGE.max),
  unitPrice: moneySchema,
  unitCost: moneySchema,
});

export const OrderSchema = z.strictObject({
  id: idSchema,
  number: z.string().regex(/^ORD-\d{6,}$/),
  storeId: idSchema,
  items: z.array(OrderItemSchema).min(1).max(MAX_ORDER_LINES),
  total: moneySchema,
  margin: signedMoneySchema,
  customer: CustomerSchema,
  status: z.literal("NEW"),
  createdAt: isoDateSchema,
});

// Someone who ordered in a store, with the details of their latest order. Orders with the same phone are one customer.
export const StoreCustomerSchema = z.strictObject({
  id: idSchema,
  name: CustomerSchema.shape.name,
  phone: CustomerSchema.shape.phone,
  address: CustomerSchema.shape.address,
  city: CustomerSchema.shape.city,
  orderCount: z.number().int().min(1),
  // Sum of the order totals, which can exceed the limit of one amount.
  totalOrdered: z.number().int().min(0),
  lastOrderAt: isoDateSchema,
});

export const SessionSchema = z.strictObject({
  userId: idSchema,
  email: z.email().nullable(),
  isDemo: z.boolean(),
});

export type Customer = z.infer<typeof CustomerSchema>;
export type OrderItem = z.infer<typeof OrderItemSchema>;
export type Order = z.infer<typeof OrderSchema>;
export type StoreCustomer = z.infer<typeof StoreCustomerSchema>;
export type Session = z.infer<typeof SessionSchema>;
