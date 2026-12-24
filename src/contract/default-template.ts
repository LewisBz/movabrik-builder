import type { Language } from "./catalogs";
import type { StoreSnapshot } from "./snapshot";

// The fixed texts of the default template, per language. Apart from the store name they are generic on purpose.
const COPY: Record<Language, {
  readonly products: string;
  readonly whyUs: string;
  readonly headline: string;
  readonly subheadline: string;
  readonly shopNow: string;
  readonly productsTitle: string;
  readonly badges: readonly [string, string, string];
  readonly footer: string;
  readonly contact: string;
}> = {
  en: {
    products: "Products",
    whyUs: "Why us",
    headline: "Welcome to our store",
    subheadline: "Carefully chosen products, delivered to your door",
    shopNow: "Shop now",
    productsTitle: "Our products",
    badges: ["Cash on delivery", "Fast shipping", "Easy returns"],
    footer: "Thanks for shopping with us",
    contact: "Contact us on WhatsApp",
  },
  es: {
    products: "Productos",
    whyUs: "Por qué elegirnos",
    headline: "Bienvenido a nuestra tienda",
    subheadline: "Productos cuidadosamente elegidos, entregados en tu puerta",
    shopNow: "Ver colección",
    productsTitle: "Nuestros productos",
    badges: ["Pago contra entrega", "Envío rápido", "Cambios fáciles"],
    footer: "Gracias por comprar con nosotros",
    contact: "Escríbenos por WhatsApp",
  },
};

// First draft of a new store, and the result when generation fails twice. Apart from the
// store name its content is generic on purpose. Every call returns a fresh object.
export function createDefaultSnapshot(storeName: string, language: Language = "en"): StoreSnapshot {
  const copy = COPY[language];
  return {
    schemaVersion: "1.0",
    language,
    theme: {
      paletteId: "ivory-ink",
      headingFont: "Montserrat",
      bodyFont: "Inter",
      scale: "md",
      radius: "md",
    },
    sections: [
      {
        id: "nav",
        type: "Navbar",
        props: {
          storeName,
          links: [
            { label: copy.products, targetSectionId: "products" },
            { label: copy.whyUs, targetSectionId: "trust" },
          ],
          showCart: true,
        },
      },
      {
        id: "hero",
        type: "HeroBanner",
        props: {
          headline: copy.headline,
          subheadline: copy.subheadline,
          ctaText: copy.shopNow,
          assetId: "neutral-texture-01",
          alignment: "left",
        },
      },
      {
        id: "products",
        type: "ProductGrid",
        props: {
          title: copy.productsTitle,
          columns: 3,
          showPrice: true,
          filter: "all",
          featuredProductIds: [],
        },
      },
      {
        id: "trust",
        type: "TrustBadges",
        props: {
          badges: [
            { icon: "cash-on-delivery", text: copy.badges[0] },
            { icon: "shipping", text: copy.badges[1] },
            { icon: "returns", text: copy.badges[2] },
          ],
        },
      },
      {
        id: "footer",
        type: "Footer",
        props: {
          text: copy.footer,
          contact: copy.contact,
          links: [{ label: copy.products, targetSectionId: "products" }],
        },
      },
    ],
  };
}
