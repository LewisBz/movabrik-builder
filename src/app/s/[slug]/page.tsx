import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { LiveStore } from "./live-store";
import { StoreRefresher } from "./store-refresher";
import { missingStorePolicy, loadPublishedStore } from "./store-data";
import { buildStoreMetadata, buildStoreViewport } from "./store-metadata";

// Static with incremental revalidation: the page is cached per slug and never rendered per visitor.
// force-static keeps the route cacheable (a dynamic render would send no-store). It reads no cookies or session.
// Safety net only (300 seconds, see STORE_REVALIDATE_SECONDS). Publishing invalidates the store tag at once.
export const dynamic = "force-static";
export const revalidate = 300;

interface StorePageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export async function generateMetadata({ params }: StorePageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildStoreMetadata(slug, await loadPublishedStore(slug));
}

export async function generateViewport({ params }: StorePageProps): Promise<Viewport> {
  const { slug } = await params;
  return buildStoreViewport(await loadPublishedStore(slug));
}

export default async function StorePage({ params }: StorePageProps) {
  const { slug } = await params;
  const lookup = await loadPublishedStore(slug);
  if (lookup.status === "missing" && missingStorePolicy() === "not-found") notFound();

  const server = lookup.status === "found" ? lookup.store : null;
  const view = server === null ? null : <LiveStore published={server.published} />;

  if ((process.env.NEXT_PUBLIC_GATEWAY_SOURCE ?? "simulated") !== "simulated") {
    return (
      <main id="main" className="flex flex-1 flex-col">
        {view}
        <StoreRefresher />
      </main>
    );
  }

  // Imported here, not at the top: a real source must not pull the browser bridge into the bundle.
  const { StoreBridge } = await import("./store-bridge");
  return (
    <main id="main" className="flex flex-1 flex-col">
      <StoreBridge slug={slug} fingerprint={server?.fingerprint ?? null} serverView={view} />
      {server === null ? (
        <noscript>
          <p className="px-6 py-16 text-lg text-fg-muted">
            This store is not available. <span lang="es">Esta tienda no está disponible.</span>
          </p>
        </noscript>
      ) : null}
    </main>
  );
}
