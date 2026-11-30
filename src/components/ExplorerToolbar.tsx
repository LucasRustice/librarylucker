import {
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  LayoutGrid,
  List,
  RefreshCw,
} from 'lucide-react';
import type {
  ActiveSection,
  BreadcrumbNode,
  ItemCategory,
  SortOption,
  ViewMode,
} from '../types/library';
import { CATEGORY_MAP, CATEGORY_ORDER } from '../utils/categories';

interface ExplorerToolbarProps {
  activeSection: ActiveSection;
  breadcrumbs: BreadcrumbNode[];
  canGoBack: boolean;
  isSearching: boolean;
  searchQuery: string;
  availableCategories: ItemCategory[];
  selectedCategory: ItemCategory | 'all';
  sortOption: SortOption;
  viewMode: ViewMode;
  isRefreshing: boolean;
  onBack: () => void;
  onBreadcrumbClick: (index: number) => void;
  onCategoryChange: (cat: ItemCategory | 'all') => void;
  onSortChange: (sort: SortOption) => void;
  onRefresh: () => void;
  onViewModeChange: (mode: ViewMode) => void;
}

export function ExplorerToolbar({
  activeSection,
  breadcrumbs,
  canGoBack,
  isSearching,
  searchQuery,
  availableCategories,
  selectedCategory,
  sortOption,
  viewMode,
  isRefreshing,
  onBack,
  onBreadcrumbClick,
  onCategoryChange,
  onSortChange,
  onRefresh,
  onViewModeChange,
}: ExplorerToolbarProps) {
  const orderedCategories = CATEGORY_ORDER.filter((cat) => availableCategories.includes(cat));
  const showCategoryBar = orderedCategories.length > 1;

  return (
    <div className="space-y-3.5 pt-5 pb-4 sm:space-y-4 sm:pt-6 sm:pb-5">
      {/* Linha 1: Voltar + Breadcrumbs + Controles */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Voltar para pasta anterior"
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#293243] bg-[#151A24] px-3 text-xs font-medium text-[#F4F6FA] whitespace-nowrap transition-colors duration-150 hover:border-[#648BFF]/60 hover:bg-[#1B2230] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar</span>
          </button>

          {activeSection === 'favorites' ? (
            <div className="min-w-0 flex-1 truncate text-sm font-medium text-[#F4F6FA]">
              Seus Favoritos
            </div>
          ) : activeSection === 'updates' ? (
            <div className="min-w-0 flex-1 truncate text-sm font-medium text-[#F4F6FA]">
              Últimos envios no Google Drive
            </div>
          ) : isSearching ? (
            <div className="min-w-0 flex-1 truncate text-sm text-[#929BAA]">
              Resultados para <span className="font-medium text-[#F4F6FA]">“{searchQuery}”</span>
            </div>
          ) : (
            <nav
              aria-label="Caminho das pastas"
              className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1 text-sm"
            >
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <div key={crumb.id} className="flex shrink-0 items-center gap-1">
                    {index > 0 && (
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-[#929BAA]/50"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => onBreadcrumbClick(index)}
                      aria-current={isLast ? 'page' : undefined}
                      className={`max-w-[180px] truncate rounded px-1.5 py-1.5 text-xs sm:max-w-none sm:py-1 sm:text-sm whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] ${
                        isLast
                          ? 'cursor-default font-semibold text-[#F4F6FA]'
                          : 'text-[#929BAA] hover:bg-[#151A24] hover:text-[#52D6D0]'
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </div>
                );
              })}
            </nav>
          )}
        </div>

        {/* Controles à direita (encaixe total no celular sem quebra feia) */}
        <div className="flex w-full items-center justify-between gap-2 lg:w-auto lg:justify-end">
          {/* Ordenação */}
          <div className="relative flex min-w-0 flex-1 items-center lg:flex-initial">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#929BAA]"
              aria-hidden="true"
            />
            <select
              value={sortOption}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Ordenar resultados"
              className="h-11 w-full appearance-none rounded-lg border border-[#293243] bg-[#151A24] pl-8 pr-8 text-xs font-medium text-[#F4F6FA] transition-colors hover:border-[#648BFF]/50 focus:border-[#648BFF] focus:outline-none focus:ring-2 focus:ring-[#648BFF]/30 sm:h-10 lg:w-auto"
            >
              <option value="name_asc">Nome (A–Z)</option>
              <option value="name_desc">Nome (Z–A)</option>
              <option value="modified_desc">Mais recentes</option>
              <option value="size_desc">Maior tamanho</option>
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Atualizar */}
            {activeSection === 'browse' && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                title="Atualizar conteúdo"
                aria-label="Atualizar conteúdo"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#293243] bg-[#151A24] text-[#929BAA] transition-colors hover:border-[#52D6D0]/50 hover:text-[#52D6D0] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-[#52D6D0]' : ''}`} />
              </button>
            )}

            {/* Alternador Grade / Lista */}
            {activeSection !== 'updates' && (
              <div
                className="inline-flex items-center rounded-lg border border-[#293243] bg-[#0D111A] p-1"
                role="group"
                aria-label="Modo de visualização"
              >
                <button
                  type="button"
                  onClick={() => onViewModeChange('grid')}
                  aria-label="Visualização em grade"
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors sm:h-8 sm:w-8 ${
                    viewMode === 'grid'
                      ? 'bg-[#1B2230] text-[#648BFF]'
                      : 'text-[#929BAA] hover:text-[#F4F6FA]'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('list')}
                  aria-label="Visualização em lista"
                  aria-pressed={viewMode === 'list'}
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors sm:h-8 sm:w-8 ${
                    viewMode === 'list'
                      ? 'bg-[#1B2230] text-[#648BFF]'
                      : 'text-[#929BAA] hover:text-[#F4F6FA]'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Linha 2: Filtros reais por categoria detectada */}
      {showCategoryBar && (
        <div
          className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
          role="group"
          aria-label="Filtrar por tipo de conteúdo"
        >
          <button
            type="button"
            onClick={() => onCategoryChange('all')}
            className={`min-h-[38px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
              selectedCategory === 'all'
                ? 'border-[#648BFF]/60 bg-[#648BFF]/15 text-[#F4F6FA]'
                : 'border-[#293243] bg-[#151A24] text-[#929BAA] hover:text-[#F4F6FA]'
            }`}
          >
            Todos
          </button>

          {orderedCategories.map((cat) => {
            const meta = CATEGORY_MAP[cat];
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={`min-h-[38px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? 'border-[#52D6D0]/60 bg-[#52D6D0]/15 text-[#F4F6FA]'
                    : 'border-[#293243] bg-[#151A24] text-[#929BAA] hover:text-[#F4F6FA]'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
