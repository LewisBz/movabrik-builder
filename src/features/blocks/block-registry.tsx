import type { ReactNode } from "react";
import type { z } from "zod";
import {
  CompositionPropsSchema,
  FooterPropsSchema,
  HeroPropsSchema,
  NavbarPropsSchema,
  ProductGridPropsSchema,
  TrustBadgesPropsSchema,
  type Language,
  type Section,
  type SectionType,
  type Theme,
} from "@/contract";
import type { BlockContext, BlockProps, PropsOf } from "./block-context";
import { compositionFromHero } from "./composition/from-hero";
import { Composition } from "./sections/composition";
import { Footer } from "./sections/footer";
import { HeroBanner } from "./sections/hero-banner";
import { Navbar } from "./sections/navbar";
import { ProductGrid } from "./sections/product-grid";
import { TrustBadges } from "./sections/trust-badges";

export interface BlockDefinition<T extends SectionType> {
  readonly type: T;
  // Short name for the editor and for messages about a block that cannot be shown.
  readonly label: string;
  readonly description: string;
  // Navbar is always first and Footer always last. Other blocks may sit anywhere.
  readonly placement: "first" | "last" | "any";
  readonly repeatable: boolean;
  readonly propsSchema: z.ZodType<PropsOf<T>>;
  // Fresh default props for a new block of this type, in the language and the look of the store.
  readonly createProps: (language: Language, theme: Theme) => PropsOf<T>;
  // A plain function without hooks: the renderer calls it directly, so that a failure stays in its section.
  readonly Component: (props: BlockProps<PropsOf<T>>) => ReactNode;
}

interface DefaultProps {
  readonly Navbar: PropsOf<"Navbar">;
  readonly HeroBanner: PropsOf<"HeroBanner">;
  readonly ProductGrid: PropsOf<"ProductGrid">;
  readonly TrustBadges: PropsOf<"TrustBadges">;
  readonly Footer: PropsOf<"Footer">;
}

const DEFAULT_PROPS: Record<Language, DefaultProps> = {
  en: {
    Navbar: { storeName: "My store", links: [], showCart: true },
    HeroBanner: {
      headline: "Welcome to our store",
      subheadline: "Carefully chosen products, delivered to your door",
      ctaText: "Shop now",
      assetId: "neutral-texture-01",
      alignment: "left",
    },
    ProductGrid: { title: "Our products", columns: 3, showPrice: true, filter: "all", featuredProductIds: [] },
    TrustBadges: {
      badges: [
        { icon: "cash-on-delivery", text: "Cash on delivery" },
        { icon: "shipping", text: "Fast shipping" },
        { icon: "returns", text: "Easy returns" },
      ],
    },
    Footer: { text: "Thanks for shopping with us", contact: "Contact us on WhatsApp", links: [] },
  },
  es: {
    Navbar: { storeName: "Mi tienda", links: [], showCart: true },
    HeroBanner: {
      headline: "Bienvenido a nuestra tienda",
      subheadline: "Productos cuidadosamente elegidos, entregados en tu puerta",
      ctaText: "Ver colección",
      assetId: "neutral-texture-01",
      alignment: "left",
    },
    ProductGrid: { title: "Nuestros productos", columns: 3, showPrice: true, filter: "all", featuredProductIds: [] },
    TrustBadges: {
      badges: [
        { icon: "cash-on-delivery", text: "Pago contra entrega" },
        { icon: "shipping", text: "Envío rápido" },
        { icon: "returns", text: "Cambios fáciles" },
      ],
    },
    Footer: { text: "Gracias por comprar con nosotros", contact: "Escríbenos por WhatsApp", links: [] },
  },
};

// Every section type needs an entry. Missing one is a type error, because the record covers every SectionType.
export const BLOCK_REGISTRY: { readonly [K in SectionType]: BlockDefinition<K> } = {
  Navbar: {
    type: "Navbar",
    label: "Navbar",
    description: "Store name, links to the sections and the cart. Always the first block.",
    placement: "first",
    repeatable: false,
    propsSchema: NavbarPropsSchema,
    createProps: (language) => structuredClone(DEFAULT_PROPS[language].Navbar),
    Component: Navbar,
  },
  HeroBanner: {
    type: "HeroBanner",
    label: "Hero banner",
    description: "Large headline, short text and a call to action over a picture.",
    placement: "any",
    repeatable: true,
    propsSchema: HeroPropsSchema,
    createProps: (language) => structuredClone(DEFAULT_PROPS[language].HeroBanner),
    Component: HeroBanner,
  },
  Composition: {
    type: "Composition",
    label: "Layers",
    description: "Texts, pictures, buttons and shapes that the owner places freely on a grid.",
    placement: "any",
    repeatable: true,
    propsSchema: CompositionPropsSchema,
    createProps: (language, theme) => compositionFromHero(DEFAULT_PROPS[language].HeroBanner, theme),
    Component: Composition,
  },
  ProductGrid: {
    type: "ProductGrid",
    label: "Product grid",
    description: "Products in a grid, all of them or only the featured ones, with optional prices.",
    placement: "any",
    repeatable: true,
    propsSchema: ProductGridPropsSchema,
    createProps: (language) => structuredClone(DEFAULT_PROPS[language].ProductGrid),
    Component: ProductGrid,
  },
  TrustBadges: {
    type: "TrustBadges",
    label: "Trust badges",
    description: "Two to four short reasons to buy, each with an icon.",
    placement: "any",
    repeatable: true,
    propsSchema: TrustBadgesPropsSchema,
    createProps: (language) => structuredClone(DEFAULT_PROPS[language].TrustBadges),
    Component: TrustBadges,
  },
  Footer: {
    type: "Footer",
    label: "Footer",
    description: "Closing text, contact details and links. Always the last block.",
    placement: "last",
    repeatable: false,
    propsSchema: FooterPropsSchema,
    createProps: (language) => structuredClone(DEFAULT_PROPS[language].Footer),
    Component: Footer,
  },
};

// Calls the registry component of one validated section. The switch narrows the union, so each block gets its own
// props. The component runs during this call, not later, so the caller can catch what it throws.
export function renderBlock(section: Section, ctx: BlockContext): ReactNode {
  switch (section.type) {
    case "Navbar":
      return BLOCK_REGISTRY.Navbar.Component({ props: section.props, ctx });
    case "HeroBanner":
      return BLOCK_REGISTRY.HeroBanner.Component({ props: section.props, ctx });
    case "Composition":
      return BLOCK_REGISTRY.Composition.Component({ props: section.props, ctx });
    case "ProductGrid":
      return BLOCK_REGISTRY.ProductGrid.Component({ props: section.props, ctx });
    case "TrustBadges":
      return BLOCK_REGISTRY.TrustBadges.Component({ props: section.props, ctx });
    case "Footer":
      return BLOCK_REGISTRY.Footer.Component({ props: section.props, ctx });
    default:
      return assertNever(section);
  }
}

function assertNever(value: never): never {
  throw new Error(`No block registered for ${JSON.stringify(value)}`);
}
