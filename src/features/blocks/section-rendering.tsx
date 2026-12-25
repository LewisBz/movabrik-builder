import type { ReactNode } from "react";
import type { Section, SectionType } from "@/contract";
import { renderBlock } from "./block-registry";
import type { BlockContext, StoreSlots } from "./block-context";
import { SectionBoundary } from "./client/section-boundary";
import { SectionCheck } from "./client/section-check";
import { hasPageHeading } from "./sections/composition";
import { runServerParts } from "./server-parts";

// The markup of each section that rendered, by section id, and whether one of them carries the page h1.
export interface RenderedSections {
  readonly content: ReadonlyMap<string, ReactNode>;
  readonly pageHeadingId: string | null;
  // The Navbar that rendered the cart control, so no floating cart button is needed.
  readonly cartSectionId: string | null;
}

type SharedContext = Omit<BlockContext, "renderedIds" | "catalogueId" | "isPageHeading">;

// Grids go first because the buttons of a hero and of a composition point to one, and links are built last, once it is known what rendered.
const RENDER_ORDER: Record<SectionType, number> = {
  ProductGrid: 0,
  HeroBanner: 1,
  Composition: 1,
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
    const isPageHeading = shared.mode === "live" && pageHeadingId === null && canCarryPageHeading(section);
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

function canCarryPageHeading(section: Section): boolean {
  if (section.type === "Composition") return hasPageHeading(section.props);
  return section.type === "HeroBanner" || section.type === "Navbar";
}

// Slots are made by other code and may contain components that throw later, while React renders them. Each one
// gets its own check on the server and its own boundary in the browser, so a failure removes the control and not the
// block around it. A Suspense boundary would do the first part too, but React sends what is inside apart and shows it
// later with a script: the buttons to buy then came last on a slow phone, and moved the page.
export function guardSlots(slots: StoreSlots): StoreSlots {
  const guard = (name: string, node: ReactNode) => {
    let content: ReactNode;
    try {
      content = runServerParts(node);
    } catch (error) {
      console.error(`The control "${name}" of the store failed to render.`, error);
      return null;
    }
    return (
      <SectionBoundary fallback={null}>
        <SectionCheck sectionId={`slot-${name}`} fallback={null}>
          {content}
        </SectionCheck>
      </SectionBoundary>
    );
  };
  const { cart, addToCart, cartRoot } = slots;
  return {
    ...(cart ? { cart: guard("cart", cart) } : {}),
    ...(addToCart ? { addToCart: (product) => guard(`add-${product.id}`, addToCart(product)) } : {}),
    ...(cartRoot ? { cartRoot: (navbarCart) => guard("cart-root", cartRoot(navbarCart)) } : {}),
  };
}
