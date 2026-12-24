import {
  summarizeDiff,
  type AssetId,
  type Currency,
  type Niche,
  type Order,
  type Product,
  type Store,
  type StoreRevision,
  type StoreSnapshot,
  type Theme,
  type TrustBadge,
} from "@/contract";

export const MOCK_STORAGE_KEY = "storefront-builder.mock-state";
export const MOCK_STATE_VERSION = 3;

// Fixture passwords only unlock the simulated adapter. They are not credentials.
export const FIXTURE_PASSWORD = "mock-password-1";

// Generic supplier catalogue, without brands. Costs are in Colombian pesos.
export interface SupplierItem {
  readonly supplierRef: string;
  readonly title: string;
  readonly category: string;
  readonly cost: number;
  readonly assetId: AssetId;
  readonly niche: Niche;
}

export const SUPPLIER_CATALOG: readonly SupplierItem[] = [
  { supplierRef: "SUP-0001", title: "Amber oud 50 ml", category: "Perfume", cost: 92000, assetId: "perfume-dark-01", niche: "perfume" },
  { supplierRef: "SUP-0002", title: "Citrus veil 50 ml", category: "Perfume", cost: 71000, assetId: "perfume-light-01", niche: "perfume" },
  { supplierRef: "SUP-0003", title: "Velvet rose 100 ml", category: "Perfume", cost: 118000, assetId: "perfume-gold-02", niche: "perfume" },
  { supplierRef: "SUP-0004", title: "Linen shirt", category: "Shirts", cost: 58000, assetId: "fashion-linen-01", niche: "fashion" },
  { supplierRef: "SUP-0005", title: "Denim jacket", category: "Outerwear", cost: 96000, assetId: "fashion-denim-02", niche: "fashion" },
  { supplierRef: "SUP-0006", title: "Leather handbag", category: "Accessories", cost: 135000, assetId: "fashion-leather-04", niche: "fashion" },
  { supplierRef: "SUP-0007", title: "Ceramic dish set", category: "Kitchen", cost: 64000, assetId: "home-kitchen-02", niche: "home" },
  { supplierRef: "SUP-0008", title: "Brass floor lamp", category: "Lighting", cost: 124000, assetId: "home-lamp-03", niche: "home" },
  { supplierRef: "SUP-0009", title: "Linen cushion set", category: "Textiles", cost: 45000, assetId: "home-living-01", niche: "home" },
  { supplierRef: "SUP-0010", title: "Wireless headphones", category: "Audio", cost: 105000, assetId: "tech-desk-01", niche: "tech" },
  { supplierRef: "SUP-0011", title: "Smartphone 128 GB", category: "Phones", cost: 620000, assetId: "tech-phone-02", niche: "tech" },
  { supplierRef: "SUP-0012", title: "Wireless speaker", category: "Audio", cost: 88000, assetId: "tech-speaker-04", niche: "tech" },
];

// Suggested price: 60 percent margin on cost, rounded to 100 minor units.
export function suggestPrice(cost: number): number {
  return Math.max(100, Math.round((cost * 1.6) / 100) * 100);
}

export interface FixtureUser {
  readonly id: string;
  readonly email: string;
}

export interface FixtureStore {
  readonly store: Store;
  readonly ownerId: string;
  readonly niche: Niche;
  readonly draftSnapshot: StoreSnapshot;
}

interface StoreSeed {
  readonly key: string;
  readonly niche: Niche;
  // Niches the store stocks, when more than the one it is designed around.
  readonly stocks?: readonly Niche[];
  readonly currency: Currency;
  readonly whatsappPhone: string | null;
  readonly slug: string;
  readonly name: string;
  readonly ownerId: string;
  readonly email: string;
}

const ESENCIA: StoreSeed = {
  key: "esencia",
  niche: "perfume",
  currency: "COP",
  whatsappPhone: "573001112233",
  slug: "casa-esencia",
  name: "Casa Esencia",
  ownerId: "user-esencia",
  email: "owner.esencia@example.test",
};

const URBANO: StoreSeed = {
  key: "urbano",
  niche: "fashion",
  currency: "COP",
  whatsappPhone: "573157654321",
  slug: "hilo-urbano",
  name: "Hilo Urbano",
  ownerId: "user-urbano",
  email: "owner.urbano@example.test",
};

const NIDO: StoreSeed = {
  key: "nido",
  niche: "home",
  stocks: ["home", "tech"],
  currency: "COP",
  whatsappPhone: null,
  slug: "nido-hogar",
  name: "Nido Hogar",
  ownerId: "user-nido",
  email: "owner.nido@example.test",
};

const PRODUCTS: Product[] = [ESENCIA, URBANO, NIDO].flatMap((seed) =>
  SUPPLIER_CATALOG.filter((item) => (seed.stocks ?? [seed.niche]).includes(item.niche)).map((item, index) => ({
    id: `prod-${seed.key}-${String(index + 1).padStart(2, "0")}`,
    storeId: `store-${seed.key}`,
    title: item.title,
    category: item.category,
    price: suggestPrice(item.cost),
    cost: item.cost,
    assetId: item.assetId,
    supplierRef: item.supplierRef,
  })),
);

function productIdsOf(seed: StoreSeed): string[] {
  return PRODUCTS.filter((product) => product.storeId === `store-${seed.key}`).map((product) => product.id);
}

interface SnapshotOptions {
  readonly storeName: string;
  readonly theme: Theme;
  readonly headline: string;
  readonly subheadline: string;
  readonly productsTitle: string;
  readonly assetId: AssetId;
  readonly columns: 2 | 3 | 4;
  readonly featuredProductIds: readonly string[];
  readonly footerText: string;
}

const BADGES: TrustBadge[] = [
  { icon: "cash-on-delivery", text: "Cash on delivery" },
  { icon: "shipping", text: "Home delivery" },
  { icon: "returns", text: "Easy returns" },
];

function buildSnapshot(options: SnapshotOptions): StoreSnapshot {
  const featured = options.featuredProductIds.length > 0;
  return {
    schemaVersion: "1.0",
    language: "en",
    theme: options.theme,
    sections: [
      {
        id: "nav",
        type: "Navbar",
        props: {
          storeName: options.storeName,
          links: [
            { label: "Products", targetSectionId: "products" },
            { label: "Why us", targetSectionId: "trust" },
          ],
          showCart: true,
        },
      },
      {
        id: "hero",
        type: "HeroBanner",
        props: {
          headline: options.headline,
          subheadline: options.subheadline,
          ctaText: "Shop now",
          assetId: options.assetId,
          alignment: "left",
        },
      },
      {
        id: "products",
        type: "ProductGrid",
        props: {
          title: options.productsTitle,
          columns: options.columns,
          showPrice: true,
          filter: featured ? "featured" : "all",
          featuredProductIds: [...options.featuredProductIds],
        },
      },
      { id: "trust", type: "TrustBadges", props: { badges: BADGES } },
      {
        id: "footer",
        type: "Footer",
        props: {
          text: options.footerText,
          contact: "Write to us on WhatsApp",
          links: [{ label: "Products", targetSectionId: "products" }],
        },
      },
    ],
  };
}

const ESENCIA_V1 = buildSnapshot({
  storeName: ESENCIA.name,
  theme: { paletteId: "midnight-gold", headingFont: "Playfair Display", bodyFont: "Inter", scale: "md", radius: "sm" },
  headline: "Fragrances that define you",
  subheadline: "Long-lasting scents, delivered to your door",
  productsTitle: "Our perfumes",
  assetId: "perfume-dark-01",
  columns: 3,
  featuredProductIds: [],
  footerText: "Fine fragrances, made for you",
});

const ESENCIA_V2 = buildSnapshot({
  storeName: ESENCIA.name,
  theme: { paletteId: "ivory-ink", headingFont: "Playfair Display", bodyFont: "Inter", scale: "md", radius: "sm" },
  headline: "Fragrances that define you",
  subheadline: "Long-lasting scents, delivered to your door",
  productsTitle: "Our perfumes",
  assetId: "perfume-light-01",
  columns: 3,
  featuredProductIds: productIdsOf(ESENCIA).slice(0, 3),
  footerText: "Fine fragrances, made for you",
});

const URBANO_V1 = buildSnapshot({
  storeName: URBANO.name,
  theme: { paletteId: "blush-paper", headingFont: "Cormorant Garamond", bodyFont: "Lato", scale: "md", radius: "none" },
  headline: "Everyday style, made to last",
  subheadline: "Comfortable, current pieces",
  productsTitle: "Latest pieces",
  assetId: "fashion-street-03",
  columns: 2,
  featuredProductIds: [],
  footerText: "Urban fashion for every day",
});

const URBANO_V2 = buildSnapshot({
  storeName: URBANO.name,
  theme: { paletteId: "rose-noir", headingFont: "Cormorant Garamond", bodyFont: "Lato", scale: "md", radius: "none" },
  headline: "Night looks for the city",
  subheadline: "Comfortable, current pieces",
  productsTitle: "Latest pieces",
  assetId: "fashion-street-03",
  columns: 2,
  featuredProductIds: productIdsOf(URBANO).slice(0, 3),
  footerText: "Urban fashion for every day",
});

const NIDO_V1 = buildSnapshot({
  storeName: NIDO.name,
  theme: { paletteId: "sage-cream", headingFont: "Montserrat", bodyFont: "Open Sans", scale: "md", radius: "lg" },
  headline: "A warm, functional home",
  subheadline: "Furniture and accessories for every space",
  productsTitle: "For your home",
  assetId: "home-living-01",
  columns: 4,
  featuredProductIds: [],
  footerText: "Practical décor for your home",
});

function revision(
  id: string,
  seed: StoreSeed,
  parent: StoreRevision | null,
  authorType: StoreRevision["authorType"],
  message: string,
  snapshot: StoreSnapshot,
  createdAt: string,
): StoreRevision {
  return {
    id,
    storeId: `store-${seed.key}`,
    parentRevId: parent?.id ?? null,
    authorType,
    message,
    diffSummary: summarizeDiff(parent ? parent.snapshot : null, snapshot),
    snapshot,
    createdAt,
  };
}

const ESENCIA_REV1 = revision("rev-esencia-1", ESENCIA, null, "AI", "Initial draft from prompt", ESENCIA_V1, "2026-12-20T10:00:00.000Z");
const ESENCIA_REV2 = revision("rev-esencia-2", ESENCIA, ESENCIA_REV1, "MANUAL", "Feature three perfumes", ESENCIA_V2, "2026-12-22T15:00:00.000Z");
const URBANO_REV1 = revision("rev-urbano-1", URBANO, null, "AI", "Initial draft from prompt", URBANO_V1, "2026-12-18T09:00:00.000Z");
const URBANO_REV2 = revision("rev-urbano-2", URBANO, URBANO_REV1, "MANUAL", "Night look and featured coats", URBANO_V2, "2026-12-22T16:30:00.000Z");
const NIDO_REV1 = revision("rev-nido-1", NIDO, null, "MANUAL", "First draft", NIDO_V1, "2026-12-21T11:15:00.000Z");

export const REVISIONS: StoreRevision[] = [ESENCIA_REV1, ESENCIA_REV2, URBANO_REV1, URBANO_REV2, NIDO_REV1];

function storeOf(seed: StoreSeed, draftRevId: string, publishedRevId: string | null): Store {
  return {
    id: `store-${seed.key}`,
    slug: seed.slug,
    name: seed.name,
    currency: seed.currency,
    whatsappPhone: seed.whatsappPhone,
    draftRevId,
    publishedRevId,
  };
}

export const STORES: FixtureStore[] = [
  { store: storeOf(ESENCIA, "rev-esencia-2", "rev-esencia-2"), ownerId: ESENCIA.ownerId, niche: ESENCIA.niche, draftSnapshot: ESENCIA_V2 },
  { store: storeOf(URBANO, "rev-urbano-2", "rev-urbano-1"), ownerId: URBANO.ownerId, niche: URBANO.niche, draftSnapshot: URBANO_V2 },
  { store: storeOf(NIDO, "rev-nido-1", null), ownerId: NIDO.ownerId, niche: NIDO.niche, draftSnapshot: NIDO_V1 },
];

export const USERS: FixtureUser[] = [ESENCIA, URBANO, NIDO].map((seed) => ({ id: seed.ownerId, email: seed.email }));

function orderFrom(
  number: number,
  seed: StoreSeed,
  customer: Order["customer"],
  lines: readonly { readonly productId: string; readonly quantity: number }[],
  createdAt: string,
): Order {
  const items = lines.map((line) => {
    const product = PRODUCTS.find((candidate) => candidate.id === line.productId);
    if (!product) throw new Error(`fixture product missing: ${line.productId}`);
    return {
      productId: product.id,
      title: product.title,
      quantity: line.quantity,
      unitPrice: product.price,
      unitCost: product.cost,
    };
  });
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const margin = items.reduce((sum, item) => sum + (item.unitPrice - item.unitCost) * item.quantity, 0);
  const suffix = String(number).padStart(6, "0");
  return {
    id: `order-${suffix}`,
    number: `ORD-${suffix}`,
    storeId: `store-${seed.key}`,
    items,
    total,
    margin,
    customer,
    status: "NEW",
    createdAt,
  };
}

export const ORDERS: Order[] = [
  orderFrom(
    1,
    ESENCIA,
    { name: "Ana Pérez", phone: "3001234567", address: "Calle 10 # 5-20", city: "Bogotá", notes: "Leave at reception" },
    [
      { productId: "prod-esencia-01", quantity: 2 },
      { productId: "prod-esencia-02", quantity: 1 },
    ],
    "2026-12-21T12:00:00.000Z",
  ),
  orderFrom(
    2,
    ESENCIA,
    { name: "Luis Gómez", phone: "3109876543", address: "Carrera 7 # 32-10", city: "Medellín", notes: "" },
    [{ productId: "prod-esencia-03", quantity: 1 }],
    "2026-12-22T18:40:00.000Z",
  ),
  orderFrom(
    3,
    URBANO,
    { name: "María Torres", phone: "3157654321", address: "Calle 70 # 52-30", city: "Barranquilla", notes: "" },
    [
      { productId: "prod-urbano-02", quantity: 1 },
      { productId: "prod-urbano-03", quantity: 1 },
    ],
    "2026-12-23T09:05:00.000Z",
  ),
];

export const FIXTURES = {
  users: USERS,
  stores: STORES,
  products: PRODUCTS,
  revisions: REVISIONS,
  orders: ORDERS,
};
