import { Dices, ExternalLink, Search, X } from 'lucide-react';
import type { RefObject } from 'react';
import type { ActiveSection, SearchScope } from '../types/library';
import { BrandMark } from './BrandMark';

interface HeroSearchProps {
  searchInputRef: RefObject<HTMLInputElement | null>;
  searchQuery: string;
  searchScope: SearchScope;
  activeSection: ActiveSection;
  currentFolderName: string;
  isAtRoot: boolean;
  folderCount: number;
  fileCount: number;
  timeZone: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  onScopeChange: (scope: SearchScope) => void;
}

export function HeroSearch({
  searchInputRef,
  searchQuery,
  searchScope,
  activeSection,
  currentFolderName,
  isAtRoot,
  folderCount,
  fileCount,
  timeZone,
  onSearchChange,
  onClearSearch,
  onScopeChange,
}: HeroSearchProps) {
  return (
    <section className="relative border-b border-[#293243]/70 pb-6 pt-6 sm:pb-8 sm:pt-10">
      {/* Iluminação atmosférica discreta no fundo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-1/2 h-56 w-[min(780px,95vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(100,139,255,0.10)_0%,rgba(82,214,208,0.04)_45%,transparent_72%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-4xl">
        <div className="space-y-2.5 sm:space-y-3">
          <h1 className="font-display text-[1.75rem] leading-[1.15] font-semibold tracking-tight text-[#F4F6FA] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12] [text-wrap:balance]">
            Biblioteca Digital Lucker
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#929BAA] sm:text-[1.0625rem]">
            Uma biblioteca digital para explorar, descobrir e acessar conteúdos em um único lugar.
          </p>

          {/* Metadados contextuais limpos em texto plano sem cápsulas */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs text-[#929BAA] sm:gap-x-2.5 sm:text-[13px]">
            <span className="inline-flex max-w-full items-center gap-1.5 truncate font-medium text-[#F4F6FA]/90">
              {activeSection === 'browse' && isAtRoot && (
                <BrandMark className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">
                {activeSection === 'favorites'
                  ? 'Coleção salva localmente'
                  : activeSection === 'updates'
                  ? 'Envios recentes no Google Drive'
                  : currentFolderName}
              </span>
            </span>
            <span aria-hidden="true" className="text-[#293243]">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              {folderCount} {folderCount === 1 ? 'pasta' : 'pastas'}
            </span>
            <span aria-hidden="true" className="text-[#293243]">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              {fileCount} {fileCount === 1 ? 'arquivo' : 'arquivos'}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-[#293243]">·</span>
            <span className="hidden sm:inline font-mono-tabular text-[#929BAA]/80">
              {timeZone}
            </span>
          </div>
        </div>

        {/* Barra de pesquisa em destaque (16px no mobile evita zoom automático do iOS) */}
        <div className="mt-5 space-y-3 sm:mt-6">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-5 w-5 text-[#648BFF] sm:left-4"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={
                activeSection === 'favorites'
                  ? 'Filtrar entre seus favoritos...'
                  : activeSection === 'updates'
                  ? 'Filtrar atualizações recentes...'
                  : 'Pesquisar por título, pasta ou mídia...'
              }
              aria-label="Pesquisar na Biblioteca Digital Lucker"
              autoComplete="off"
              className="h-12 w-full rounded-xl border border-[#293243] bg-[#0D111A]/95 pl-11 pr-11 text-base text-[#F4F6FA] placeholder-[#929BAA]/65 shadow-[inset_0_1px_0_0_rgba(244,246,250,0.03)] transition-all duration-150 focus:border-[#648BFF] focus:bg-[#151A24] focus:outline-none focus:ring-4 focus:ring-[#648BFF]/15 sm:h-14 sm:pl-12 sm:pr-12 sm:text-[15px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Limpar pesquisa"
                className="absolute right-1.5 flex h-10 w-10 items-center justify-center rounded-lg text-[#929BAA] transition-colors hover:bg-[#1B2230] hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:right-2.5"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Linha de escopo e atalhos externos 100% adaptada para celular */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            {activeSection === 'browse' ? (
              <div
                className="grid w-full grid-cols-2 rounded-lg border border-[#293243] bg-[#0D111A] p-1 sm:inline-flex sm:w-fit"
                role="group"
                aria-label="Escopo da pesquisa"
              >
                <button
                  type="button"
                  onClick={() => onScopeChange('global')}
                  className={`min-h-[38px] rounded-md px-2.5 py-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors duration-150 sm:min-h-0 sm:px-3 ${
                    searchScope === 'global'
                      ? 'bg-[#1B2230] text-[#F4F6FA]'
                      : 'text-[#929BAA] hover:text-[#F4F6FA]'
                  }`}
                >
                  Toda a biblioteca
                </button>
                <button
                  type="button"
                  disabled={isAtRoot}
                  onClick={() => onScopeChange('folder')}
                  className={`min-h-[38px] truncate rounded-md px-2.5 py-1.5 text-center text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:px-3 ${
                    searchScope === 'folder'
                      ? 'bg-[#1B2230] text-[#52D6D0]'
                      : 'text-[#929BAA] hover:text-[#F4F6FA]'
                  }`}
                >
                  Pasta atual
                </button>
              </div>
            ) : (
              <span className="hidden text-xs text-[#929BAA]/80 sm:inline">
                Pressione <span className="font-mono-tabular text-[#F4F6FA]/80">/</span> para buscar rapidamente
              </span>
            )}

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
              <a
                href="https://bibliotecalucker.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#293243] bg-[#151A24] px-3.5 py-2 text-center text-xs font-medium text-[#F4F6FA] shadow-[inset_0_1px_0_0_rgba(244,246,250,0.03)] transition-colors duration-150 hover:border-[#648BFF]/60 hover:bg-[#1B2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:min-h-0 sm:w-auto sm:whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#648BFF]" />
                <span>Não achou o livro? Pesquise aqui</span>
              </a>

              <a
                href="https://lucasrustice.github.io/DADOS-LUCKER/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#293243] bg-[#151A24] px-3.5 py-2 text-center text-xs font-medium text-[#F4F6FA] shadow-[inset_0_1px_0_0_rgba(244,246,250,0.03)] transition-colors duration-150 hover:border-[#52D6D0]/60 hover:bg-[#1B2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#52D6D0] sm:h-10 sm:min-h-0 sm:w-auto sm:whitespace-nowrap"
              >
                <Dices className="h-3.5 w-3.5 shrink-0 text-[#52D6D0]" />
                <span>Gire os dados</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
