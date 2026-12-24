import { Skeleton } from "@/components/ui";

// Same proportions as a store: a bar, a hero and a grid of products.
export function StoreSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading store" className="flex flex-1 flex-col">
      <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-6 w-16" />
      </div>
      <div className="flex min-h-64 flex-col justify-center gap-4 bg-surface-sunken px-6 py-16 sm:min-h-96 sm:px-16">
        <Skeleton className="h-10 w-3/4 max-w-xl" />
        <Skeleton className="h-5 w-1/2 max-w-md" />
        <Skeleton className="h-11 w-36" />
      </div>
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-4 px-6 py-12 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-3">
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

// The same message for a store that is missing and one that is not published, so the page leaks nothing.
export function StoreUnavailable() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 lang="en" className="font-display text-4xl font-semibold text-balance text-fg">This store is not available</h1>
      <p lang="en" className="text-lg text-fg-muted">Check the address, or ask the store owner for the current link.</p>
      {/* The language of a store that does not exist is unknown, and most buyers read Spanish. */}
      <p lang="es" className="text-lg text-fg-muted">
        Esta tienda no está disponible. Revisa la dirección o pídele el enlace actual a la tienda.
      </p>
    </div>
  );
}
