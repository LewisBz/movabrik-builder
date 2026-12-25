import type { ReactNode } from "react";
import type { Language, PublicProduct, PublicStore, Section, SectionType, Theme } from "@/contract";

export type RenderMode = "live" | "preview";

// Hooks for modules built later. A slot that is not given renders nothing: there is never a placeholder button.
export interface StoreSlots {
  readonly cart?: ReactNode;
  readonly addToCart?: (product: PublicProduct) => ReactNode;
  // The cart panel and the floating cart button. The flag tells whether the Navbar already shows the cart.
  readonly cartRoot?: (navbarCart: boolean) => ReactNode;
}

export type PropsOf<T extends SectionType> = Extract<Section, { readonly type: T }>["props"];

export interface BlockContext {
  readonly store: PublicStore;
  // Only the public fields of each product. The renderer copies them, so nothing else can reach a block.
  readonly products: readonly PublicProduct[];
  readonly language: Language;
  readonly theme: Theme;
  readonly mode: RenderMode;
  readonly slots: StoreSlots;
  // Ids of the sections that render. Links point only at these, so no anchor is dead.
  readonly renderedIds: ReadonlySet<string>;
  // True for the one block that carries the h1 of a live page: the first hero or composition with a title, or the Navbar
  // when there is none.
  readonly isPageHeading: boolean;
  // Id of the first product grid that renders. The hero call to action points there.
  readonly catalogueId: string | null;
}

export interface BlockProps<P> {
  readonly props: P;
  readonly ctx: BlockContext;
}
