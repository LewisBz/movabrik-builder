import type { ReactNode } from "react";
import { z } from "zod";
import { LANGUAGES, ThemeSchema, type Language, type PublicProduct, type PublicStore, type Theme } from "@/contract";
import { StoreThemeScope } from "@/features/theme";
import { BlockNotice } from "./block-notice";
import { BLOCK_REGISTRY } from "./block-registry";
import type { RenderMode, StoreSlots } from "./block-context";
import { STORE_COPY } from "./copy";
import { PreviewGuard } from "./client/preview-guard";
import { SectionBoundary } from "./client/section-boundary";
import { SectionCheck } from "./client/section-check";
import { guardSlots, renderSections, type RenderedSections } from "./section-rendering";
import { prepareSections, type PreparedSection } from "./prepare-sections";
import { toCataloguePublic, uniqueProducts } from "./products";

export interface StoreRendererProps {
  // Sections are typed as unknown on purpose: each one is parsed with its schema before it renders.
  readonly snapshot: { readonly language: Language; readonly theme: Theme; readonly sections: readonly unknown[] };
  readonly store: PublicStore;
  readonly products: readonly PublicProduct[];
  readonly mode: RenderMode;
  readonly slots?: StoreSlots;
}

const HeaderSchema = z.object({ language: z.enum(LANGUAGES), theme: ThemeSchema });

// Renders a published or previewed store: the theme scope, then each section in order.
// A section that is invalid or throws is removed in live mode, and in preview it is replaced by a message that names it.
// A live page has exactly one h1. A preview has none, because the page around it has its own.
export function StoreRenderer({ snapshot, store, products, mode, slots = {} }: StoreRendererProps) {
  const hiddenHeading = <h1 className="sr-only">{store.name}</h1>;
  const header = HeaderSchema.safeParse({ language: snapshot.language, theme: snapshot.theme });
  if (!header.success) {
    return mode === "preview" ? <BlockNotice message={STORE_COPY.en.storeUnavailable} /> : hiddenHeading;
  }
  const { language, theme } = header.data;

  const prepared = prepareSections(snapshot.sections);
  // The editor passes no slots, so its preview never shows a cart. The floating cart is live-only.
  const guarded = guardSlots(slots);
  const rendered = renderSections(
    prepared.flatMap((item) => (item.status === "valid" ? [item.section] : [])),
    {
      store,
      products: uniqueProducts(products).map(toCataloguePublic),
      language,
      theme,
      mode,
      slots: guarded,
    },
  );

  return (
    <div lang={language} data-store-renderer data-mode={mode}>
      <StoreThemeScope theme={theme}>
        <PreviewGuard enabled={mode === "preview"}>
          {mode === "live" && rendered.pageHeadingId === null ? hiddenHeading : null}
          {prepared.map((item) => (
            <SectionSlot
              key={item.key}
              item={item}
              content={rendered.content}
              language={language}
              mode={mode}
              // What must stay reachable if this section fails on the way to the screen: the only h1 and the cart.
              heading={item.status === "valid" && item.section.id === rendered.pageHeadingId ? hiddenHeading : null}
              cart={item.status === "valid" && item.section.id === rendered.cartSectionId ? guarded.cart : null}
            />
          ))}
          {mode === "live" && guarded.cartRoot ? guarded.cartRoot(rendered.cartSectionId !== null) : null}
        </PreviewGuard>
      </StoreThemeScope>
    </div>
  );
}

interface SectionSlotProps {
  readonly item: PreparedSection;
  readonly content: RenderedSections["content"];
  readonly language: Language;
  readonly mode: RenderMode;
  readonly heading: ReactNode;
  readonly cart: ReactNode;
}

function SectionSlot({ item, content, language, mode, heading, cart }: SectionSlotProps) {
  const notice = (label: string): ReactNode =>
    mode === "preview" ? <BlockNotice message={STORE_COPY[language].blockUnavailable(label)} /> : null;

  if (item.status === "invalid") return notice(item.label);

  const { section } = item;
  const fallback = notice(BLOCK_REGISTRY[section.type].label);
  // The block function itself threw.
  if (!content.has(section.id)) return fallback;

  // The sticky navbar is the wrapper itself, so it sticks against the whole store rather than its own height.
  const placement = section.type === "Navbar" && mode === "live" ? "sticky top-0 z-10" : "";

  // Something nested in the block threw. Links to the section still lead to its place.
  const failed =
    mode === "preview" ? (
      fallback
    ) : (
      <div id={section.id} className="scroll-mt-20">
        {heading}
        {cart ? <div className="flex justify-end px-4 py-2">{cart}</div> : null}
      </div>
    );

  return (
    <SectionBoundary fallback={failed}>
      <SectionCheck sectionId={section.id} fallback={failed}>
        <div id={section.id} data-block={section.type} className={`scroll-mt-20 ${placement}`}>
          {content.get(section.id)}
        </div>
      </SectionCheck>
    </SectionBoundary>
  );
}
