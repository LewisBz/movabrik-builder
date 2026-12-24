import type { Language } from "@/contract";

// Fixed texts of the storefront, one dictionary per language. Product and merchant text is never translated here.
export interface StoreCopy {
  readonly locale: "es-CO" | "en-US";
  readonly addToCart: string;
  readonly cart: string;
  readonly menu: string;
  readonly navigation: string;
  readonly footerNavigation: string;
  readonly trustLabel: string;
  readonly emptyCatalogue: string;
  readonly storeUnavailable: string;
  readonly madeWith: string;
  readonly blockUnavailable: (blockLabel: string) => string;
}

export const STORE_COPY = {
  en: {
    locale: "en-US",
    addToCart: "Add to cart",
    cart: "Cart",
    menu: "Menu",
    navigation: "Store navigation",
    footerNavigation: "Footer navigation",
    trustLabel: "Why shop with us",
    emptyCatalogue: "No products to show yet.",
    storeUnavailable: "This store cannot be shown right now.",
    madeWith: "Made with Movabrik Builder",
    blockUnavailable: (blockLabel: string) => `The ${blockLabel} block could not be shown.`,
  },
  es: {
    locale: "es-CO",
    addToCart: "Agregar al carrito",
    cart: "Carrito",
    menu: "Menú",
    navigation: "Navegación de la tienda",
    footerNavigation: "Navegación del pie de página",
    trustLabel: "Por qué comprar con nosotros",
    emptyCatalogue: "Aún no hay productos para mostrar.",
    storeUnavailable: "Esta tienda no se puede mostrar en este momento.",
    madeWith: "Hecho con Movabrik Builder",
    blockUnavailable: (blockLabel: string) => `No se pudo mostrar el bloque ${blockLabel}.`,
  },
} as const satisfies Record<Language, StoreCopy>;
