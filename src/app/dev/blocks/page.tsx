import type { Metadata } from "next";
import { StoreRenderer, type StoreSlots } from "@/features/blocks";
import { assertDevSamplesAvailable } from "../dev-guard";
import { buildSample } from "./sample";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Store blocks",
  robots: { index: false, follow: false },
};

// One failure in a component nested inside a block, and one inside a block function itself.
function BrokenCart(): never {
  throw new Error("Sample: the cart failed to render");
}

const THROWING_SLOTS: StoreSlots = {
  cart: <BrokenCart />,
  addToCart: () => {
    throw new Error("Sample: the add to cart control failed to render");
  },
};

interface BlocksSamplePageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Query: store (esencia, urbano, nido), palette, heading and body (fonts), scale, alignment (left, center), language
// (es, en), width (280 to 1280 px), case (default, max, minimal, broken, throws, empty, nohero, bare, layers,
// layers-collage, layers-longest) and mode (preview, live).
// The sample heading shows only in preview, so a live sample has exactly the headings of a store.
export default async function BlocksSamplePage({ searchParams }: BlocksSamplePageProps) {
  assertDevSamplesAvailable();
  const sample = buildSample(await searchParams);

  return (
    <main id="main" className="flex flex-col gap-6">
      {sample.mode === "preview" ? (
        <header className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 pt-8">
          <h1 className="text-3xl font-bold">Store blocks</h1>
          <p className="text-fg-muted">
            The five blocks of a store, rendered with the same renderer the published store uses.
          </p>
        </header>
      ) : null}
      <div className="mx-auto" style={{ width: sample.width ? `${sample.width}px` : "100%", maxWidth: "100%" }}>
        <StoreRenderer
          snapshot={sample.snapshot}
          store={sample.store}
          products={sample.products}
          mode={sample.mode}
          slots={sample.sampleCase === "throws" ? THROWING_SLOTS : undefined}
        />
      </div>
    </main>
  );
}
