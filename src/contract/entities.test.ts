import { describe, expect, it } from "vitest";
import {
  CreateOrderInputSchema,
  OrderSchema,
  ProductSchema,
  PublicProductSchema,
  PublicStoreSchema,
  SessionSchema,
  StoreRevisionSchema,
  StoreSchema,
  toPublicProduct,
} from "./index";
import { createDefaultSnapshot } from "./default-template";

const store = {
  id: "store_1",
  slug: "casa-esencia",
  name: "Casa Esencia",
  currency: "COP",
  whatsappPhone: "573001234567",
  draftRevId: "rev_2",
  publishedRevId: "rev_1",
};

const product = {
  id: "prod_1",
  storeId: "store_1",
  title: "Amber oud",
  category: "Perfume",
  price: 189000,
  cost: 92000,
  assetId: "perfume-dark-01" as const,
  supplierRef: "SUP-0001",
};

const customer = {
  name: "Ana Pérez",
  phone: "3001234567",
  address: "Calle 10 # 5-20",
  city: "Bogotá",
  notes: "",
};

describe("Store", () => {
  it("accepts a store, with or without a WhatsApp phone", () => {
    expect(StoreSchema.safeParse(store).success).toBe(true);
    expect(StoreSchema.safeParse({ ...store, whatsappPhone: null }).success).toBe(true);
  });

  it("rejects currencies outside the closed list", () => {
    expect(StoreSchema.safeParse({ ...store, currency: "EUR" }).success).toBe(false);
  });

  it("requires E.164 digits without a plus sign", () => {
    expect(StoreSchema.safeParse({ ...store, whatsappPhone: "+573001234567" }).success).toBe(false);
    expect(StoreSchema.safeParse({ ...store, whatsappPhone: "0123" }).success).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(StoreSchema.safeParse({ ...store, ownerId: "user_1" }).success).toBe(false);
  });

  it("exposes only public fields through PublicStoreSchema", () => {
    const publicStore = { slug: store.slug, name: store.name, currency: store.currency, whatsappPhone: store.whatsappPhone };
    expect(PublicStoreSchema.safeParse(publicStore).success).toBe(true);
    expect(PublicStoreSchema.safeParse({ ...publicStore, draftRevId: "rev_2" }).success).toBe(false);
  });
});

describe("StoreRevision", () => {
  const revision = {
    id: "rev_1",
    storeId: "store_1",
    parentRevId: null,
    authorType: "AI",
    message: "Initial draft",
    diffSummary: "Created · 5 sections",
    snapshot: createDefaultSnapshot("Casa Prueba"),
    createdAt: "2026-12-20T10:00:00.000Z",
  };

  it("accepts AI and MANUAL authors", () => {
    expect(StoreRevisionSchema.safeParse(revision).success).toBe(true);
    expect(StoreRevisionSchema.safeParse({ ...revision, authorType: "MANUAL" }).success).toBe(true);
  });

  it("rejects other authors and non-ISO timestamps", () => {
    expect(StoreRevisionSchema.safeParse({ ...revision, authorType: "HUMAN" }).success).toBe(false);
    expect(StoreRevisionSchema.safeParse({ ...revision, createdAt: "20/12/2026" }).success).toBe(false);
  });

  it("rejects an invalid snapshot", () => {
    expect(StoreRevisionSchema.safeParse({ ...revision, snapshot: { schemaVersion: "2.0" } }).success).toBe(false);
  });
});

describe("Product and PublicProduct", () => {
  it("keeps cost and supplierRef on the owner product", () => {
    expect(ProductSchema.safeParse(product).success).toBe(true);
  });

  it("requires money as non-negative integer minor units", () => {
    expect(ProductSchema.safeParse({ ...product, price: 189.5 }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, price: -1 }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, cost: 0, price: 0 }).success).toBe(true);
  });

  it("builds a public product without cost or supplierRef", () => {
    const publicProduct = toPublicProduct(product);
    expect(publicProduct).toEqual({
      id: "prod_1",
      storeId: "store_1",
      title: "Amber oud",
      category: "Perfume",
      price: 189000,
      assetId: "perfume-dark-01",
    });
    expect(PublicProductSchema.safeParse(publicProduct).success).toBe(true);
  });

  it("rejects cost and supplierRef in PublicProductSchema", () => {
    const publicProduct = toPublicProduct(product);
    expect(PublicProductSchema.safeParse({ ...publicProduct, cost: 92000 }).success).toBe(false);
    expect(PublicProductSchema.safeParse({ ...publicProduct, supplierRef: "SUP-0001" }).success).toBe(false);
  });
});

describe("Order", () => {
  const order = {
    id: "order_1",
    number: "ORD-000001",
    storeId: "store_1",
    items: [
      { productId: "prod_1", title: "Amber oud", quantity: 2, unitPrice: 189000, unitCost: 92000 },
    ],
    total: 378000,
    margin: 194000,
    customer,
    status: "NEW",
    createdAt: "2026-12-21T12:00:00.000Z",
  };

  it("accepts a new order with its customer data", () => {
    expect(OrderSchema.safeParse(order).success).toBe(true);
  });

  it("accepts only the NEW status", () => {
    expect(OrderSchema.safeParse({ ...order, status: "SHIPPED" }).success).toBe(false);
  });

  it("allows a negative margin when an item is sold below cost", () => {
    const loss = { ...order, margin: -1000 };
    expect(OrderSchema.safeParse(loss).success).toBe(true);
  });
});

describe("CreateOrderInput", () => {
  const input = {
    requestId: "request-1",
    slug: "casa-esencia",
    items: [{ productId: "prod_1", quantity: 2 }],
    customer,
  };

  it("accepts a slug, product ids, quantities and customer data", () => {
    expect(CreateOrderInputSchema.safeParse(input).success).toBe(true);
  });

  it("rejects client-supplied prices, costs and totals", () => {
    for (const key of ["unitPrice", "total", "margin", "cost"]) {
      const tampered = { ...input, items: [{ productId: "prod_1", quantity: 1, [key]: 1 }] };
      expect(CreateOrderInputSchema.safeParse(tampered).success).toBe(false);
    }
    expect(CreateOrderInputSchema.safeParse({ ...input, total: 1 }).success).toBe(false);
  });

  it("requires a request id", () => {
    const { requestId, ...rest } = input;
    expect(requestId).toBe("request-1");
    expect(CreateOrderInputSchema.safeParse(rest).success).toBe(false);
  });

  it("limits quantities to 1 through 99", () => {
    const withQuantity = (quantity: number) => ({ ...input, items: [{ productId: "prod_1", quantity }] });
    expect(CreateOrderInputSchema.safeParse(withQuantity(0)).success).toBe(false);
    expect(CreateOrderInputSchema.safeParse(withQuantity(99)).success).toBe(true);
    expect(CreateOrderInputSchema.safeParse(withQuantity(100)).success).toBe(false);
  });

  it("rejects an empty cart and a product listed twice", () => {
    expect(CreateOrderInputSchema.safeParse({ ...input, items: [] }).success).toBe(false);
    const twice = { ...input, items: [{ productId: "prod_1", quantity: 1 }, { productId: "prod_1", quantity: 2 }] };
    expect(CreateOrderInputSchema.safeParse(twice).success).toBe(false);
  });

  it("requires customer data with a blank name rejected", () => {
    expect(CreateOrderInputSchema.safeParse({ ...input, customer: { ...customer, name: "  " } }).success).toBe(false);
    expect(CreateOrderInputSchema.safeParse({ ...input, customer: { ...customer, notes: undefined } }).success).toBe(false);
  });
});

describe("Session", () => {
  it("allows a missing email for demo visitors", () => {
    expect(SessionSchema.safeParse({ userId: "user_1", email: null, isDemo: true }).success).toBe(true);
    expect(SessionSchema.safeParse({ userId: "user_1", email: "not-an-email", isDemo: false }).success).toBe(false);
  });
});
