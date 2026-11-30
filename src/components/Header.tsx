import { Search } from 'lucide-react';
import type { ActiveSection } from '../types/library';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  activeSection: ActiveSection;
  favoritesCount: number;
  updatesCount: number;
  onSelectSection: (section: ActiveSection) => void;
  onResetToRoot: () => void;
  onFocusSearch: () => void;
}

export function Header({
  activeSection,
  favoritesCount,
  updatesCount,
  onSelectSection,
  onResetToRoot,
  onFocusSearch,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#293243]/75 bg-[#08090D]/85 backdrop-blur-xl">
      {/* Linha principal (3 zonas no desktop; marca + buscar no celular sem espremer) */}
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:gap-6 sm:px-6 lg:px-8">
        {/* Zona 1: Marca */}
        <button
          type="button"
          onClick={onResetToRoot}
          className="group flex min-w-0 shrink items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:gap-3"
        >
          <BrandMark className="h-8 w-8 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]" />
          <span className="truncate font-display text-[15px] font-semibold tracking-tight text-[#F4F6FA] sm:text-lg">
            Biblioteca Digital Lucker
          </span>
        </button>

        {/* Zona 2 (Desktop): Navegação em linha única */}
        <nav className="hidden items-center gap-7 md:flex" aria-label="Navegação principal">
          <button
            type="button"
            onClick={() => onSelectSection('browse')}
            className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] rounded ${
              activeSection === 'browse'
                ? 'text-[#F4F6FA]'
                : 'text-[#929BAA] hover:text-[#F4F6FA]'
            }`}
          >
            Acervo
            {activeSection === 'browse' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[#648BFF]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('updates')}
            className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] rounded ${
              activeSection === 'updates'
                ? 'text-[#F4F6FA]'
                : 'text-[#929BAA] hover:text-[#F4F6FA]'
            }`}
          >
            <span>Atualizações</span>
            {updatesCount > 0 && (
              <span className="ml-1.5 font-mono-tabular text-xs text-[#52D6D0]">
                ({updatesCount})
              </span>
            )}
            {activeSection === 'updates' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[#52D6D0]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('favorites')}
            className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] rounded ${
              activeSection === 'favorites'
                ? 'text-[#F4F6FA]'
                : 'text-[#929BAA] hover:text-[#F4F6FA]'
            }`}
          >
            <span>Favoritos</span>
            {favoritesCount > 0 && (
              <span className="ml-1.5 font-mono-tabular text-xs text-[#9275E8]">
                ({favoritesCount})
              </span>
            )}
            {activeSection === 'favorites' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[#9275E8]"
              />
            )}
          </button>
        </nav>

        {/* Zona 3: Ação primária */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onFocusSearch}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#293243] bg-[#151A24] px-3 text-sm font-medium text-[#F4F6FA] whitespace-nowrap shrink-0 shadow-[inset_0_1px_0_0_rgba(244,246,250,0.04)] transition-colors duration-150 hover:border-[#648BFF]/60 hover:bg-[#1B2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:px-3.5"
            aria-label="Ir para o campo de pesquisa"
          >
            <Search className="h-4 w-4 text-[#648BFF]" />
            <span className="hidden sm:inline">Pesquisar</span>
            <kbd className="hidden md:inline-block font-mono-tabular text-[11px] text-[#929BAA]">
              /
            </kbd>
          </button>
        </div>
      </div>

      {/* Navegação mobile em grade simétrica (3 colunas iguais sem corte ou sobreposição) */}
      <nav
        className="grid grid-cols-3 border-t border-[#293243]/60 bg-[#08090D]/90 md:hidden"
        aria-label="Navegação mobile"
      >
        <button
          type="button"
          onClick={() => onSelectSection('browse')}
          className={`relative flex h-11 items-center justify-center px-2 text-xs font-medium whitespace-nowrap transition-colors ${
            activeSection === 'browse'
              ? 'text-[#F4F6FA]'
              : 'text-[#929BAA] active:text-[#F4F6FA]'
          }`}
        >
          <span>Acervo</span>
          {activeSection === 'browse' && (
            <span
              aria-hidden="true"
              className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#648BFF]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('updates')}
          className={`relative flex h-11 items-center justify-center gap-1 px-2 text-xs font-medium whitespace-nowrap transition-colors ${
            activeSection === 'updates'
              ? 'text-[#F4F6FA]'
              : 'text-[#929BAA] active:text-[#F4F6FA]'
          }`}
        >
          <span>Atualizações</span>
          {updatesCount > 0 && (
            <span className="font-mono-tabular text-[11px] text-[#52D6D0]">
              ({updatesCount})
            </span>
          )}
          {activeSection === 'updates' && (
            <span
              aria-hidden="true"
              className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#52D6D0]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('favorites')}
          className={`relative flex h-11 items-center justify-center gap-1 px-2 text-xs font-medium whitespace-nowrap transition-colors ${
            activeSection === 'favorites'
              ? 'text-[#F4F6FA]'
              : 'text-[#929BAA] active:text-[#F4F6FA]'
          }`}
        >
          <span>Favoritos</span>
          {favoritesCount > 0 && (
            <span className="font-mono-tabular text-[11px] text-[#9275E8]">
              ({favoritesCount})
            </span>
          )}
          {activeSection === 'favorites' && (
            <span
              aria-hidden="true"
              className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#9275E8]"
            />
          )}
        </button>
      </nav>
    </header>
  );
}
