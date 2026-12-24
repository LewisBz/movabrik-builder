import { Suspense, type ReactNode } from "react";
import type { Section, SectionType } from "@/contract";
import { renderBlock } from "./block-registry";
import type { BlockContext, StoreSlots } from "./block-context";
import { SectionBoundary } from "./client/section-boundary";
import { runServerParts } from "./server-parts";

// The markup of each section that rendered, by section id, and whether one of them carries the page h1.
export interface RenderedSections {
  readonly content: ReadonlyMap<string, ReactNode>;
  readonly pageHeadingId: string | null;
  // The Navbar that rendered the cart control, so no floating cart button is needed.
  readonly cartSectionId: string | null;
}

type SharedContext = Omit<BlockContext, "renderedIds" | "catalogueId" | "isPageHeading">;

// Grids go first because the hero button points to one, and links are built last, once it is known what rendered.
const RENDER_ORDER: Record<SectionType, number> = {
  ProductGrid: 0,
  HeroBanner: 1,
  TrustBadges: 2,
  Footer: 3,
  Navbar: 4,
};

// Calls every block here, inside a try (and on the server, what is nested in it), instead of leaving React to call
// it behind a Suspense boundary. React
// streams large boundaries out of order and reveals them with a script, so they would be missing without JavaScript.
export function renderSections(sections: readonly Section[], shared: SharedContext): RenderedSections {
  const content = new Map<string, ReactNode>();
  const renderedIds = new Set(sections.map((section) => section.id));
  let catalogueId: string | null = null;
  let pageHeadingId: string | null = null;
  let cartSectionId: string | null = null;

  const ordered = [...sections].sort((first, second) => RENDER_ORDER[first.type] - RENDER_ORDER[second.type]);
  for (const section of ordered) {
    const isPageHeading =
      shared.mode === "live" && pageHeadingId === null && (section.type === "HeroBanner" || section.type === "Navbar");
    let node: ReactNode = null;
    try {
      node = runServerParts(renderBlock(section, { ...shared, renderedIds, catalogueId, isPageHeading }));
    } catch (error) {
      console.error(`The ${section.type} block "${section.id}" failed to render.`, error);
      renderedIds.delete(section.id);
      continue;
    }
    if (node === null) {
      // It rendered nothing: its empty wrapper stays, and no link may point to it.
      renderedIds.delete(section.id);
    } else {
      if (isPageHeading) pageHeadingId = section.id;
      if (section.type === "ProductGrid") catalogueId ??= section.id;
      if (section.type === "Navbar" && section.props.showCart && shared.slots.cart) cartSectionId = section.id;
    }
    content.set(section.id, node);
  }

  return { content, pageHeadingId, cartSectionId };
}

// Slots are made by other code and may contain components that throw later, while React renders them. Each one
// gets its own boundary, so a failure removes the control and not the block around it. Slots are interactive
// controls, so it does not matter that a large one could be revealed by script.
export function guardSlots(slots: StoreSlots): StoreSlots {
  const guard = (node: ReactNode) => (
    <SectionBoundary fallback={null}>
      <Suspense fallback={null}>{node}</Suspense>
    </SectionBoundary>
  );
  const { cart, addToCart, cartRoot } = slots;
  return {
    ...(cart ? { cart: guard(cart) } : {}),
    ...(addToCart ? { addToCart: (product) => guard(addToCart(product)) } : {}),
    ...(cartRoot ? { cartRoot: (navbarCart) => guard(cartRoot(navbarCart)) } : {}),
  };
}
