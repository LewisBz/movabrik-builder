import { Skeleton } from "./skeleton";

// The outline of a list that is loading: a line of figures and then its rows, so nothing jumps when they arrive.
export function TableSkeleton({ label, rows = 6, picture = false }: { readonly label: string; readonly rows?: number; readonly picture?: boolean }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-6">
      <div className="flex gap-8 border-y border-border py-3">
        {[0, 1, 2].map((figure) => (
          <div key={figure} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
      <div className="flex flex-col divide-y divide-border border-y border-border">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex items-center gap-4 py-3">
            {picture ? <Skeleton className="size-11 shrink-0" /> : null}
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="ml-auto h-4 w-16" />
            <Skeleton className="h-4 w-16 max-sm:hidden" />
          </div>
        ))}
      </div>
    </div>
  );
}
