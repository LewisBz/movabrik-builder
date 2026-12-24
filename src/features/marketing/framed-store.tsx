import { toPublicProduct } from "@/contract";
import { StoreRenderer } from "@/features/blocks/store-renderer";
import type { ExampleStore } from "./examples";

// A store laid out at a real phone or desktop width and then scaled to the width of its frame. It is CSS only,
// so the size is right before JavaScript runs and nothing moves afterwards. The angle functions turn the ratio
// of two lengths into the plain number that scale() needs.
const FRAME_CSS = `
@property --frame-width { syntax: "<length>"; inherits: true; initial-value: 390px; }
.store-frame { container-type: inline-size; position: relative; overflow: hidden; }
.store-canvas { --design-width: 390px; --frame-width: 100cqi; position: absolute; top: 0; left: 0; width: var(--design-width); transform-origin: 0 0; transform: scale(tan(atan2(var(--frame-width), var(--design-width)))); }
@media (min-width: 48rem) {
  .store-canvas { --design-width: 1200px; }
  /* A shorter first screen than a browser window would give, so a row of products fits in the frame. */
  .store-canvas [data-block=HeroBanner] > section > div { min-height: 28rem; }
  .store-canvas [data-block=ProductGrid] > section { padding-block: 3rem; }
}
`;

// The preview is inert: it leaves the tab order and the accessibility tree. The page describes it in text.
export function FramedStore({ example, className = "" }: { readonly example: ExampleStore; readonly className?: string }) {
  return (
    <>
      <style href="store-frame" precedence="default">
        {FRAME_CSS}
      </style>
      <div inert className={`store-frame ${className}`}>
        <div data-store-canvas className="store-canvas">
          <StoreRenderer
            snapshot={example.snapshot}
            store={example.store}
            products={example.products.map(toPublicProduct)}
            mode="preview"
          />
        </div>
      </div>
    </>
  );
}

export function BrowserBar() {
  return (
    <div aria-hidden="true" className="flex items-center gap-2 border-b border-border bg-surface-sunken px-4 py-1.5">
      <span className="size-2.5 rounded-pill bg-border-strong" />
      <span className="size-2.5 rounded-pill bg-border-strong" />
      <span className="size-2.5 rounded-pill bg-border-strong" />
      <span className="ml-2 truncate rounded-pill bg-surface px-3 text-xs text-fg-muted">Example store</span>
    </div>
  );
}
