import type { AssetId, Product, PublicStore, StoreSnapshot, Theme, TrustBadge } from "@/contract";

// Static example stores for the landing page. They are written for the page, not taken from the mock
// fixtures, and tests check them against the contract. Prices follow the contract's rule of a 60 percent
// margin on cost, in whole Colombian pesos.

export interface ExampleStore {
  readonly key: "perfume" | "clothes" | "home";
  readonly label: string;
  readonly request: string;
  readonly store: PublicStore;
  readonly products: readonly Product[];
  readonly snapshot: StoreSnapshot;
}

interface SnapshotInput {
  readonly storeName: string;
  readonly theme: Theme;
  readonly headline: string;
  readonly subheadline: string;
  readonly ctaText: string;
  readonly assetId: AssetId;
  readonly productsTitle: string;
  readonly columns: 2 | 3 | 4;
  readonly footerText: string;
  readonly badges: readonly [TrustBadge, TrustBadge, TrustBadge];
}

function snapshotFor(input: SnapshotInput): StoreSnapshot {
  return {
    schemaVersion: "1.0",
    language: "en",
    theme: input.theme,
    sections: [
      {
        id: "nav",
        type: "Navbar",
        props: {
          storeName: input.storeName,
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
          headline: input.headline,
          subheadline: input.subheadline,
          ctaText: input.ctaText,
          assetId: input.assetId,
          alignment: "left",
        },
      },
      {
        id: "products",
        type: "ProductGrid",
        props: {
          title: input.productsTitle,
          columns: input.columns,
          showPrice: true,
          filter: "all",
          featuredProductIds: [],
        },
      },
      { id: "trust", type: "TrustBadges", props: { badges: [...input.badges] } },
      {
        id: "footer",
        type: "Footer",
        props: {
          text: input.footerText,
          contact: "Write to us on WhatsApp",
          links: [{ label: "Products", targetSectionId: "products" }],
        },
      },
    ],
  };
}

function product(storeId: string, index: number, title: string, category: string, cost: number, price: number, assetId: AssetId): Product {
  return {
    id: `${storeId}-${index}`,
    storeId,
    title,
    category,
    price,
    cost,
    assetId,
    supplierRef: `EX-${storeId.toUpperCase()}-${index}`,
  };
}

const PERFUME_ID = "ex-perfume";
const CLOTHES_ID = "ex-clothes";
const HOME_ID = "ex-home";

export const EXAMPLE_STORES: readonly ExampleStore[] = [
  {
    key: "perfume",
    label: "Perfume shop",
    request: "A perfume shop with a dark, elegant look. Cash on delivery and orders on WhatsApp.",
    store: { slug: "aroma-nocturno", name: "Aroma Nocturno", currency: "COP", whatsappPhone: null },
    products: [
      product(PERFUME_ID, 1, "Night oud 50 ml", "Perfume", 92000, 147200, "perfume-dark-01"),
      product(PERFUME_ID, 2, "Citrus veil 50 ml", "Perfume", 71000, 113600, "perfume-light-01"),
      product(PERFUME_ID, 3, "Velvet rose 100 ml", "Perfume", 118000, 188800, "perfume-gold-02"),
      product(PERFUME_ID, 4, "Cedar trail 100 ml", "Perfume", 104000, 166400, "perfume-flatlay-03"),
    ],
    snapshot: snapshotFor({
      storeName: "Aroma Nocturno",
      theme: { paletteId: "midnight-gold", headingFont: "Cormorant Garamond", bodyFont: "Lato", scale: "lg", radius: "none" },
      headline: "Perfumes for the evening",
      subheadline: "Long-lasting scents in dark glass, delivered to your door.",
      ctaText: "Shop the collection",
      assetId: "perfume-dark-01",
      productsTitle: "The collection",
      columns: 4,
      footerText: "Thank you for choosing us",
      badges: [
        { icon: "cash-on-delivery", text: "Cash on delivery" },
        { icon: "shipping", text: "Home delivery" },
        { icon: "secure", text: "Private, secure orders" },
      ],
    }),
  },
  {
    key: "clothes",
    label: "Everyday clothes",
    request: "Everyday clothes in calm colours for the whole week.",
    store: { slug: "diario-textil", name: "Diario Textil", currency: "COP", whatsappPhone: null },
    products: [
      product(CLOTHES_ID, 1, "Linen shirt", "Shirts", 58000, 92800, "fashion-linen-01"),
      product(CLOTHES_ID, 2, "Denim jacket", "Outerwear", 96000, 153600, "fashion-denim-02"),
      product(CLOTHES_ID, 3, "Leather handbag", "Accessories", 135000, 216000, "fashion-leather-04"),
      product(CLOTHES_ID, 4, "Canvas sneakers", "Footwear", 82000, 131200, "fashion-street-03"),
    ],
    snapshot: snapshotFor({
      storeName: "Diario Textil",
      theme: { paletteId: "sage-cream", headingFont: "Poppins", bodyFont: "Inter", scale: "md", radius: "lg" },
      headline: "Everyday clothes for the whole week",
      subheadline: "Simple pieces in calm colours that mix with what you already own.",
      ctaText: "Shop the new season",
      assetId: "fashion-linen-01",
      productsTitle: "This week's pieces",
      columns: 4,
      footerText: "Thank you for shopping with us",
      badges: [
        { icon: "cash-on-delivery", text: "Cash on delivery" },
        { icon: "shipping", text: "Fast shipping" },
        { icon: "returns", text: "Easy returns" },
      ],
    }),
  },
  {
    key: "home",
    label: "Things for the home",
    request: "Things for the home with a warm, simple look.",
    store: { slug: "hogar-sereno", name: "Hogar Sereno", currency: "COP", whatsappPhone: null },
    products: [
      product(HOME_ID, 1, "Ceramic dish set", "Kitchen", 64000, 102400, "home-kitchen-02"),
      product(HOME_ID, 2, "Brass floor lamp", "Lighting", 124000, 198400, "home-lamp-03"),
      product(HOME_ID, 3, "Linen cushion set", "Textiles", 45000, 72000, "home-living-01"),
      product(HOME_ID, 4, "Storage box set", "Storage", 38000, 60800, "neutral-texture-01"),
    ],
    snapshot: snapshotFor({
      storeName: "Hogar Sereno",
      theme: { paletteId: "ocean-breeze", headingFont: "Montserrat", bodyFont: "Open Sans", scale: "md", radius: "sm" },
      headline: "Things that make home feel finished",
      subheadline: "Warm, useful pieces for the kitchen, the living room and the reading corner.",
      ctaText: "See the home collection",
      assetId: "home-living-01",
      productsTitle: "For the home",
      columns: 4,
      footerText: "Thanks for visiting our home store",
      badges: [
        { icon: "returns", text: "Easy returns" },
        { icon: "support", text: "Help on WhatsApp" },
        { icon: "cash-on-delivery", text: "Cash on delivery" },
      ],
    }),
  },
];

// The products of the perfume example, used in the profit table.
export const PROFIT_EXAMPLE: readonly Product[] = EXAMPLE_STORES[0]?.products ?? [];
