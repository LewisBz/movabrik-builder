import type { PublicProduct, PublicStore } from "@/contract";
import { StoreRenderer, type StoreRendererProps } from "@/features/blocks/store-renderer";
import { RevealMarker } from "./reveal-marker";
import { ZoomRepair } from "./zoom-repair";

// A store laid out at a real phone, tablet or desktop width and then fitted to the width of its frame. Both fits are
// CSS only, so the size is right before JavaScript runs and nothing moves afterwards.
// - "clip" (marketing): a fixed-height frame; the store is scaled with transform and the rest is cut off.
// - "scroll" (builder): the store is scaled with zoom, so its real height scrolls inside the frame. Safari needs help
//   with it: see zoom-repair.
// The angle functions turn the ratio of two lengths into the plain number that scale() and zoom need.
const FRAME_CSS = `
@property --frame-width { syntax: "<length>"; inherits: true; initial-value: 390px; }
.store-frame { container-type: inline-size; position: relative; isolation: isolate; overflow: hidden; }
.store-scroll { overflow: auto; overscroll-behavior: contain; }
.store-canvas { --design-width: 390px; width: var(--design-width); }
.store-canvas[data-device="tablet"] { --design-width: 768px; }
.store-canvas[data-device="desktop"] { --design-width: 1200px; }
@media (min-width: 48rem) {
  .store-canvas[data-device="responsive"] { --design-width: 1200px; }
}
/* A shorter first screen than a browser window would give, so a row of products fits in the frame. */
@media (min-width: 48rem) {
  .store-canvas:is([data-device="responsive"], [data-device="desktop"]) [data-block=HeroBanner] > section > div:only-child { min-height: 28rem; }
  .store-canvas:is([data-device="responsive"], [data-device="desktop"]) [data-block=ProductGrid] > section { padding-block: 3rem; }
}
.store-canvas[data-fit="clip"] { --frame-width: 100cqi; position: absolute; top: 0; left: 0; transform-origin: 0 0; transform: scale(tan(atan2(var(--frame-width), var(--design-width)))); }
.store-canvas[data-fit="scroll"] { zoom: min(1, tan(atan2(100cqi, var(--design-width)))); }
[data-zoom="transform"] { overflow: clip; }
[data-zoom="transform"] > .store-canvas[data-fit="scroll"] { --frame-width: 100cqi; zoom: 1; transform-origin: 0 0; transform: scale(min(1, tan(atan2(var(--frame-width), var(--design-width))))); }
@media (prefers-reduced-motion: no-preference) {
  .store-reveal [data-block] { animation: store-section-in 240ms cubic-bezier(0.2, 0, 0, 1) both; }
}
@keyframes store-section-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
}
`;

export type PreviewDevice = "responsive" | "phone" | "tablet" | "desktop";
export type PreviewFit = "clip" | "scroll";

export interface StorePreviewProps {
  readonly snapshot: StoreRendererProps["snapshot"];
  readonly store: PublicStore;
  readonly products: readonly PublicProduct[];
  readonly device?: PreviewDevice;
  readonly fit?: PreviewFit;
  // Names the scrolling region of the "scroll" fit.
  readonly label?: string;
  // When it changes, the sections come in one after another from the top.
  readonly revealKey?: string;
  readonly className?: string;
}

// The preview is inert: it leaves the tab order and the accessibility tree. A scrolling preview is the one
// focusable element, so keyboard users can scroll it, and the page describes the store in text.
export function StorePreview({
  snapshot,
  store,
  products,
  device = "responsive",
  fit = "clip",
  label,
  revealKey,
  className = "",
}: StorePreviewProps) {
  const revealing = revealKey !== undefined;
  const canvas = (
    <div
      key={revealKey}
      data-store-canvas
      data-device={device}
      data-fit={fit}
      className={`store-canvas${revealing ? " store-reveal" : ""}`}
    >
      {revealing ? <RevealMarker /> : null}
      {fit === "scroll" ? <ZoomRepair /> : null}
      <StoreRenderer snapshot={snapshot} store={store} products={products} mode="preview" />
    </div>
  );

  if (fit === "scroll") {
    return (
      <>
        <style href="store-frame" precedence="default">
          {FRAME_CSS}
        </style>
        <div role="region" aria-label={label} tabIndex={0} data-store-frame className={`store-frame store-scroll ${className}`}>
          <div inert>{canvas}</div>
        </div>
      </>
    );
  }

  return (
    <>
      <style href="store-frame" precedence="default">
        {FRAME_CSS}
      </style>
      <div data-store-frame className={`store-frame ${className}`}>
        <div inert>{canvas}</div>
      </div>
    </>
  );
}
