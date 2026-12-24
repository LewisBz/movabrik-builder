import type { StoreSnapshot } from "./snapshot";

// First draft of a new store, and the result when generation fails twice. Apart from the
// store name its content is generic on purpose. Every call returns a fresh object.
export function createDefaultSnapshot(storeName: string): StoreSnapshot {
  return {
    schemaVersion: "1.0",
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
          headline: "Welcome to our store",
          subheadline: "Carefully chosen products, delivered to your door",
          ctaText: "Shop now",
          assetId: "neutral-texture-01",
          alignment: "left",
        },
      },
      {
        id: "products",
        type: "ProductGrid",
        props: {
          title: "Our products",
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
            { icon: "cash-on-delivery", text: "Cash on delivery" },
            { icon: "shipping", text: "Fast shipping" },
            { icon: "returns", text: "Easy returns" },
          ],
        },
      },
      {
        id: "footer",
        type: "Footer",
        props: {
          text: "Thanks for shopping with us",
          contact: "Contact us on WhatsApp",
          links: [{ label: "Products", targetSectionId: "products" }],
        },
      },
    ],
  };
}
