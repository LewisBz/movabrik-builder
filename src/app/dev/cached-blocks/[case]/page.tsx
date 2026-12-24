import { StoreRenderer } from "@/features/blocks";
import { assertDevSamplesAvailable } from "../../dev-guard";
import { buildSample } from "../../blocks/sample";

// The same samples, cached like a published store page. A server error that a dynamic page survives can still make
// a cached page answer 500, so the tests need both.
export const dynamic = "force-static";
export const revalidate = 300;

export default async function CachedBlocksSamplePage({ params }: { readonly params: Promise<{ readonly case: string }> }) {
  assertDevSamplesAvailable();
  const sample = buildSample({ case: (await params).case, mode: "live" });
  return (
    <main id="main" className="flex flex-col">
      <StoreRenderer snapshot={sample.snapshot} store={sample.store} products={sample.products} mode="live" />
    </main>
  );
}
