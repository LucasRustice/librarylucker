import { ArrowRight, Clock, Download, RefreshCw, Star } from 'lucide-react';
import type { LibraryItem } from '../types/library';
import { CategoryIcon } from './MediaCards';

interface UpdatesPanelProps {
  updates: LibraryItem[];
  isLoading: boolean;
  error: string | null;
  mode: 'compact' | 'full';
  isFavorite: (id: string) => boolean;
  onRefresh: () => void;
  onOpenItem: (item: LibraryItem) => void;
  onDownload: (item: LibraryItem) => void;
  onToggleFavorite: (item: LibraryItem) => void;
  onViewAll?: () => void;
}

export function UpdatesPanel({
  updates,
  isLoading,
  error,
  mode,
  isFavorite,
  onRefresh,
  onOpenItem,
  onDownload,
  onToggleFavorite,
  onViewAll,
}: UpdatesPanelProps) {
  const visibleRows = mode === 'compact' ? updates.slice(0, 5) : updates;

  return (
    <section
      aria-label="Atualizações recentes do acervo"
      className="overflow-hidden rounded-2xl border border-[#293243]/90 bg-[#0D111A]/95 shadow-[inset_0_1px_0_0_rgba(244,246,250,0.04)]"
    >
      {/* Cabeçalho da seção */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#293243]/80 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#293243] bg-[#151A24] text-[#52D6D0]">
            <Clock className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold tracking-tight text-[#F4F6FA] sm:text-base">
              Atualizações
            </h2>
            <p className="truncate text-xs text-[#929BAA]">
              Últimos arquivos adicionados ao Google Drive
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Atualizar lista de envios recentes"
            title="Atualizar envios recentes"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#293243] bg-[#151A24] text-[#929BAA] transition-colors hover:border-[#52D6D0]/50 hover:text-[#52D6D0] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-9 sm:w-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-[#52D6D0]' : ''}`} />
          </button>

          {mode === 'compact' && onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#293243] bg-[#151A24] px-3 text-xs font-medium text-[#F4F6FA] whitespace-nowrap transition-colors hover:border-[#648BFF]/60 hover:bg-[#1B2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-9"
            >
              <span>Ver todas</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#648BFF]" />
            </button>
          )}
        </div>
      </div>

      {/* Corpo da lista cronológica */}
      {isLoading && visibleRows.length === 0 ? (
        <div className="divide-y divide-[#293243]/60">
          {Array.from({ length: mode === 'compact' ? 4 : 8 }).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="h-4 w-24 shrink-0 animate-pulse rounded bg-[#1B2230]" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-[#1B2230]" />
              </div>
              <div className="h-8 w-8 shrink-0 animate-pulse rounded-lg bg-[#1B2230]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="px-5 py-6 text-center text-xs text-[#929BAA]">{error}</div>
      ) : visibleRows.length === 0 ? (
        <div className="px-5 py-8 text-center text-sm text-[#929BAA]">
          Nenhuma atualização recente encontrada na pasta principal.
        </div>
      ) : (
        <ul className="divide-y divide-[#293243]/65">
          {visibleRows.map((item) => {
            const timestamp = item.createdAt || item.updatedAt || 'Data indisponível';
            const pathText =
              item.path && item.path.length > 0 ? item.path.join(' / ') : 'Pasta principal';
            const fav = isFavorite(item.id);

            return (
              <li key={item.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenItem(item);
                    }
                  }}
                  className="group flex flex-col gap-2.5 px-4 py-3.5 transition-colors duration-150 hover:bg-[#151A24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#648BFF] cursor-pointer sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    {/* Ícone no celular fica ao lado do conteúdo; data/hora legível no topo mobile e em coluna fixa no desktop */}
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#293243] bg-[#151A24] group-hover:border-[#648BFF]/40 sm:mt-0 sm:order-2 sm:h-8 sm:w-8">
                      <CategoryIcon category={item.category} className="h-4 w-4" />
                    </div>

                    <span className="hidden shrink-0 font-mono-tabular text-xs font-medium text-[#52D6D0] sm:order-1 sm:inline-block sm:w-36">
                      {timestamp}
                    </span>

                    <div className="min-w-0 flex-1 sm:order-3">
                      <div className="mb-1 flex items-center gap-2 sm:hidden">
                        <span className="font-mono-tabular text-[11px] font-medium text-[#52D6D0]">
                          {timestamp}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-sm font-medium leading-snug text-[#F4F6FA] [overflow-wrap:anywhere] group-hover:text-[#648BFF] transition-colors sm:line-clamp-1 sm:truncate">
                        {item.name}
                      </p>
                      <p className="mt-1 truncate text-xs text-[#929BAA] sm:mt-0.5">
                        {pathText}
                        <span aria-hidden="true" className="mx-1.5 text-[#293243]">·</span>
                        <span>{item.typeLabel}</span>
                        {item.size && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-[#293243]">·</span>
                            <span className="font-mono-tabular">{item.size}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Ações com área de toque confortável no celular */}
                  <div className="flex shrink-0 items-center justify-end gap-1 border-t border-[#293243]/45 pt-2 sm:border-t-0 sm:pt-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item);
                      }}
                      aria-label={fav ? 'Remover dos favoritos' : 'Favoritar'}
                      title={fav ? 'Remover dos favoritos' : 'Favoritar'}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors sm:h-9 sm:w-9 ${
                        fav
                          ? 'text-[#52D6D0] hover:bg-[#1B2230]'
                          : 'text-[#929BAA] hover:bg-[#1B2230] hover:text-[#F4F6FA]'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
                    </button>

                    {item.downloadUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDownload(item);
                        }}
                        aria-label={`Baixar ${item.name}`}
                        title="Baixar arquivo"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#648BFF] transition-colors hover:bg-[#648BFF]/15 sm:h-9 sm:w-9"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
