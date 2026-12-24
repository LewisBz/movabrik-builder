import { toStorefrontProduct } from "./public-product";
import { StorePreview } from "@/features/store-preview/store-preview";
import type { ExampleStore } from "./examples";

// The landing's example store, in the shared preview: a responsive layout clipped to a fixed frame.
export function FramedStore({ example, className = "" }: { readonly example: ExampleStore; readonly className?: string }) {
  return (
    <StorePreview
      snapshot={example.snapshot}
      store={example.store}
      products={example.products.map(toStorefrontProduct)}
      device="responsive"
      fit="clip"
      className={className}
    />
  );
}

export function BrowserBar({ label }: { readonly label: string }) {
  return (
    <div aria-hidden="true" className="flex items-center gap-2 border-b border-border bg-surface-sunken px-4 py-1.5">
      <span className="size-2.5 rounded-pill bg-border-strong" />
      <span className="size-2.5 rounded-pill bg-border-strong" />
      <span className="size-2.5 rounded-pill bg-border-strong" />
      <span className="ml-2 truncate rounded-pill bg-surface px-3 text-xs text-fg-muted">{label}</span>
    </div>
  );
}
