import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveStore } from "../../s/[slug]/live-store";
import { loadPublishedStore } from "../../s/[slug]/store-data";
import { StoreUnavailable } from "../../s/[slug]/store-view";
import { assertDevSamplesAvailable } from "../dev-guard";
import { BrowserStore } from "./browser-store";
import { brokenStoreGateway, isBrokenCase, SAMPLE_SLUG } from "./sample";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Broken store samples",
  robots: { index: false, follow: false },
};

interface BrokenStorePageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Query: case (unpriced, removed, all-unpriced, invalid-section) and path (server, browser).
export default async function BrokenStorePage({ searchParams }: BrokenStorePageProps) {
  assertDevSamplesAvailable();
  const { case: broken, path } = await searchParams;
  if (!isBrokenCase(broken)) notFound();

  if (path === "browser") {
    return (
      <main id="main" className="flex flex-1 flex-col">
        <BrowserStore broken={broken} />
      </main>
    );
  }

  const lookup = await loadPublishedStore(SAMPLE_SLUG, { gateway: brokenStoreGateway(broken), cache: (_slug, load) => load() });
  return (
    <main id="main" className="flex flex-1 flex-col">
      {lookup.status === "found" ? <LiveStore published={lookup.store.published} /> : <StoreUnavailable />}
    </main>
  );
}
