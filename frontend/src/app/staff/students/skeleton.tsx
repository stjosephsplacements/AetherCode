/** The students page while its data loads: the same bands as the page, so nothing jumps when rows arrive. */
export function RosterSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading students">
      <div className="h-9 w-64 animate-pulse rounded-[8px] bg-hover" />
      <div className="h-[104px] animate-pulse rounded-panel border border-line bg-surface" />
      <div className="overflow-hidden rounded-panel border border-line bg-surface">
        <div className="px-6 py-3">
          <div className="h-9 animate-pulse rounded-[8px] bg-hover" />
        </div>
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center gap-6 border-t border-line px-6 py-4">
            <div className="size-4 animate-pulse rounded bg-hover" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-3.5 w-40 animate-pulse rounded bg-hover" />
              <div className="h-3 w-24 animate-pulse rounded bg-hover" />
            </div>
            <div className="hidden h-3.5 w-48 animate-pulse rounded bg-hover md:block" />
            <div className="hidden h-3.5 w-20 animate-pulse rounded bg-hover md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
