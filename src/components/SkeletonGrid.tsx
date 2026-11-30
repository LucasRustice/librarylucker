import type { ViewMode } from '../types/library';

export function SkeletonGrid({ viewMode }: { viewMode: ViewMode }) {
  const count = viewMode === 'grid' ? 8 : 6;

  if (viewMode === 'list') {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Carregando itens">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="flex h-16 items-center justify-between gap-3 rounded-xl border border-[#293243]/70 bg-[#151A24]/70 px-3.5 sm:gap-4 sm:px-4"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-[#1B2230]" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-3/5 animate-pulse rounded bg-[#1B2230] sm:w-2/5" />
                <div className="h-2.5 w-2/5 animate-pulse rounded bg-[#1B2230]/80 sm:w-1/4" />
              </div>
            </div>
            <div className="h-8 w-14 shrink-0 animate-pulse rounded-lg bg-[#1B2230] sm:w-20" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-busy="true"
      aria-label="Carregando itens"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl border border-[#293243]/70 bg-[#151A24]/70"
        >
          <div className="aspect-[16/10] w-full animate-pulse bg-[#1B2230]/75" />
          <div className="space-y-3 p-4">
            <div className="h-4 w-3/4 animate-pulse rounded bg-[#1B2230]" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-[#1B2230]/80" />
          </div>
        </div>
      ))}
    </div>
  );
}
