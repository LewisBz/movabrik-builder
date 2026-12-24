import type { AssetId, Product, PublicStore, StoreSnapshot, Theme, TrustBadge } from "@/contract";
import type { Language } from "@/i18n/language";

// Static example stores for the landing page. They are written for the page, not taken from the mock fixtures, and
// tests check them against the contract. Each language has the same stores, with the same assets, themes, layouts and
// prices; only the words change. Prices follow the contract's rule of a 60 percent margin on cost, in whole pesos.

export interface ExampleStore {
  readonly key: ExampleKey;
  readonly label: string;
  readonly request: string;
  readonly store: PublicStore;
  readonly products: readonly Product[];
  readonly snapshot: StoreSnapshot;
}

type ExampleKey = "perfume" | "clothes" | "home";
type Icon = TrustBadge["icon"];

// What is the same in both languages.
interface ExampleShape {
  readonly key: ExampleKey;
  readonly store: PublicStore;
  readonly theme: Theme;
  readonly columns: 2 | 3 | 4;
  readonly heroAsset: AssetId;
  readonly badgeIcons: readonly [Icon, Icon, Icon];
  readonly products: readonly [ProductShape, ProductShape, ProductShape, ProductShape];
}

interface ProductShape {
  readonly assetId: AssetId;
  readonly cost: number;
  readonly price: number;
}

// What the visitor reads.
interface ExampleText {
  readonly label: string;
  readonly request: string;
  readonly headline: string;
  readonly subheadline: string;
  readonly ctaText: string;
  readonly productsTitle: string;
  readonly footerText: string;
  readonly navProducts: string;
  readonly navWhy: string;
  readonly contact: string;
  readonly badges: readonly [string, string, string];
  readonly titles: readonly [string, string, string, string];
  readonly categories: readonly [string, string, string, string];
}

const SHAPES: readonly ExampleShape[] = [
  {
    key: "perfume",
    store: { slug: "aroma-nocturno", name: "Aroma Nocturno", currency: "COP", whatsappPhone: null },
    theme: { paletteId: "midnight-gold", headingFont: "Cormorant Garamond", bodyFont: "Lato", scale: "lg", radius: "none" },
    columns: 4,
    heroAsset: "perfume-dark-01",
    badgeIcons: ["cash-on-delivery", "shipping", "secure"],
    products: [
      { assetId: "perfume-dark-01", cost: 92000, price: 147200 },
      { assetId: "perfume-light-01", cost: 71000, price: 113600 },
      { assetId: "perfume-gold-02", cost: 118000, price: 188800 },
      { assetId: "perfume-flatlay-03", cost: 104000, price: 166400 },
    ],
  },
  {
    key: "clothes",
    store: { slug: "diario-textil", name: "Diario Textil", currency: "COP", whatsappPhone: null },
    theme: { paletteId: "sage-cream", headingFont: "Poppins", bodyFont: "Inter", scale: "md", radius: "lg" },
    columns: 4,
    heroAsset: "fashion-linen-01",
    badgeIcons: ["cash-on-delivery", "shipping", "returns"],
    products: [
      { assetId: "fashion-linen-01", cost: 58000, price: 92800 },
      { assetId: "fashion-denim-02", cost: 96000, price: 153600 },
      { assetId: "fashion-leather-04", cost: 135000, price: 216000 },
      { assetId: "fashion-street-03", cost: 82000, price: 131200 },
    ],
  },
  {
    key: "home",
    store: { slug: "hogar-sereno", name: "Hogar Sereno", currency: "COP", whatsappPhone: null },
    theme: { paletteId: "ocean-breeze", headingFont: "Montserrat", bodyFont: "Open Sans", scale: "md", radius: "sm" },
    columns: 4,
    heroAsset: "home-living-01",
    badgeIcons: ["returns", "support", "cash-on-delivery"],
    products: [
      { assetId: "home-kitchen-02", cost: 64000, price: 102400 },
      { assetId: "home-lamp-03", cost: 124000, price: 198400 },
      { assetId: "home-living-01", cost: 45000, price: 72000 },
      { assetId: "neutral-texture-01", cost: 38000, price: 60800 },
    ],
  },
];

const TEXTS: Readonly<Record<Language, Readonly<Record<ExampleKey, ExampleText>>>> = {
  en: {
    perfume: {
      label: "Perfume shop",
      request: "A perfume shop with a dark, elegant look. Cash on delivery and orders on WhatsApp.",
      headline: "Perfumes for the evening",
      subheadline: "Long-lasting scents in dark glass, delivered to your door.",
      ctaText: "Shop the collection",
      productsTitle: "The collection",
      footerText: "Thank you for choosing us",
      navProducts: "Products",
      navWhy: "Why us",
      contact: "Write to us on WhatsApp",
      badges: ["Cash on delivery", "Home delivery", "Private, secure orders"],
      titles: ["Night oud 50 ml", "Citrus veil 50 ml", "Velvet rose 100 ml", "Cedar trail 100 ml"],
      categories: ["Perfume", "Perfume", "Perfume", "Perfume"],
    },
    clothes: {
      label: "Everyday clothes",
      request: "Everyday clothes in calm colours for the whole week.",
      headline: "Everyday clothes for the whole week",
      subheadline: "Simple pieces in calm colours that mix with what you already own.",
      ctaText: "Shop the new season",
      productsTitle: "This week's pieces",
      footerText: "Thank you for shopping with us",
      navProducts: "Products",
      navWhy: "Why us",
      contact: "Write to us on WhatsApp",
      badges: ["Cash on delivery", "Fast shipping", "Easy returns"],
      titles: ["Linen shirt", "Denim jacket", "Leather handbag", "Canvas sneakers"],
      categories: ["Shirts", "Outerwear", "Accessories", "Footwear"],
    },
    home: {
      label: "Things for the home",
      request: "Things for the home with a warm, simple look.",
      headline: "Things that make home feel finished",
      subheadline: "Warm, useful pieces for the kitchen, the living room and the reading corner.",
      ctaText: "See the home collection",
      productsTitle: "For the home",
      footerText: "Thanks for visiting our home store",
      navProducts: "Products",
      navWhy: "Why us",
      contact: "Write to us on WhatsApp",
      badges: ["Easy returns", "Help on WhatsApp", "Cash on delivery"],
      titles: ["Ceramic dish set", "Brass floor lamp", "Linen cushion set", "Storage box set"],
      categories: ["Kitchen", "Lighting", "Textiles", "Storage"],
    },
  },
  es: {
    perfume: {
      label: "Tienda de perfumes",
      request: "Una tienda de perfumes con un aire oscuro y elegante. Pago contra entrega y pedidos por WhatsApp.",
      headline: "Perfumes para la noche",
      subheadline: "Aromas de larga duración en vidrio oscuro, entregados en tu puerta.",
      ctaText: "Ver la colección",
      productsTitle: "La colección",
      footerText: "Gracias por elegirnos",
      navProducts: "Productos",
      navWhy: "Por qué nosotros",
      contact: "Escríbenos por WhatsApp",
      badges: ["Pago contra entrega", "Envío a domicilio", "Pedidos privados y seguros"],
      titles: ["Oud nocturno 50 ml", "Velo cítrico 50 ml", "Rosa aterciopelada 100 ml", "Sendero de cedro 100 ml"],
      categories: ["Perfume", "Perfume", "Perfume", "Perfume"],
    },
    clothes: {
      label: "Ropa de todos los días",
      request: "Ropa de todos los días en colores suaves para toda la semana.",
      headline: "Ropa de todos los días para toda la semana",
      subheadline: "Prendas sencillas en colores suaves que combinan con lo que ya tienes.",
      ctaText: "Ver la nueva temporada",
      productsTitle: "Las prendas de esta semana",
      footerText: "Gracias por comprar con nosotros",
      navProducts: "Productos",
      navWhy: "Por qué nosotros",
      contact: "Escríbenos por WhatsApp",
      badges: ["Pago contra entrega", "Envío rápido", "Cambios fáciles"],
      titles: ["Camisa de lino", "Chaqueta de jean", "Bolso de cuero", "Tenis de lona"],
      categories: ["Camisas", "Abrigos", "Accesorios", "Calzado"],
    },
    home: {
      label: "Cosas para el hogar",
      request: "Cosas para el hogar con un aire cálido y sencillo.",
      headline: "Cosas que hacen que la casa se sienta completa",
      subheadline: "Piezas cálidas y útiles para la cocina, la sala y el rincón de lectura.",
      ctaText: "Ver la colección del hogar",
      productsTitle: "Para el hogar",
      footerText: "Gracias por visitar nuestra tienda del hogar",
      navProducts: "Productos",
      navWhy: "Por qué nosotros",
      contact: "Escríbenos por WhatsApp",
      badges: ["Cambios fáciles", "Ayuda por WhatsApp", "Pago contra entrega"],
      titles: ["Juego de platos de cerámica", "Lámpara de pie de latón", "Juego de cojines de lino", "Juego de cajas organizadoras"],
      categories: ["Cocina", "Iluminación", "Textiles", "Almacenamiento"],
    },
  },
};

function snapshotFor(language: Language, shape: ExampleShape, text: ExampleText): StoreSnapshot {
  return {
    schemaVersion: "1.0",
    language,
    theme: shape.theme,
    sections: [
      {
        id: "nav",
        type: "Navbar",
        props: {
          storeName: shape.store.name,
          links: [
            { label: text.navProducts, targetSectionId: "products" },
            { label: text.navWhy, targetSectionId: "trust" },
          ],
          showCart: true,
        },
      },
      {
        id: "hero",
        type: "HeroBanner",
        props: {
          headline: text.headline,
          subheadline: text.subheadline,
          ctaText: text.ctaText,
          assetId: shape.heroAsset,
          alignment: "left",
        },
      },
      {
        id: "products",
        type: "ProductGrid",
        props: {
          title: text.productsTitle,
          columns: shape.columns,
          showPrice: true,
          filter: "all",
          featuredProductIds: [],
        },
      },
      {
        id: "trust",
        type: "TrustBadges",
        props: {
          badges: shape.badgeIcons.map((icon, position) => ({ icon, text: text.badges[position] ?? "" })),
        },
      },
      {
        id: "footer",
        type: "Footer",
        props: {
          text: text.footerText,
          contact: text.contact,
          links: [{ label: text.navProducts, targetSectionId: "products" }],
        },
      },
    ],
  };
}

function product(storeId: string, index: number, title: string, category: string, shape: ProductShape): Product {
  return {
    id: `${storeId}-${index}`,
    storeId,
    title,
    category,
    price: shape.price,
    cost: shape.cost,
    assetId: shape.assetId,
    supplierRef: `EX-${storeId.toUpperCase()}-${index}`,
  };
}

function storesFor(language: Language): readonly ExampleStore[] {
  return SHAPES.map((shape) => {
    const text = TEXTS[language][shape.key];
    const storeId = `ex-${shape.key}`;
    const products = shape.products.map((item, index) =>
      product(storeId, index + 1, text.titles[index] ?? "", text.categories[index] ?? "", item),
    );
    return {
      key: shape.key,
      label: text.label,
      request: text.request,
      store: shape.store,
      products,
      snapshot: snapshotFor(language, shape, text),
    };
  });
}

const STORES: Readonly<Record<Language, readonly ExampleStore[]>> = { en: storesFor("en"), es: storesFor("es") };

// The example stores of the page in one language. The first one is the perfume shop.
export function exampleStores(language: Language): readonly ExampleStore[] {
  return STORES[language];
}

// The products of the perfume example, used in the profit table and in the example order message.
export function profitExample(language: Language): readonly Product[] {
  return STORES[language][0]?.products ?? [];
}
