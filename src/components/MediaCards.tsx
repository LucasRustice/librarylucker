import {
  Archive,
  ChevronRight,
  Download,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  Image as ImageIcon,
  Music,
  Presentation,
  Share2,
  Star,
  Video,
} from 'lucide-react';
import { useState } from 'react';
import type { ItemCategory, LibraryItem } from '../types/library';
import { CATEGORY_MAP } from '../utils/categories';

export function CategoryIcon({
  category,
  className = 'h-5 w-5',
}: {
  category: ItemCategory;
  className?: string;
}) {
  switch (category) {
    case 'folder':
      return <Folder className={`${className} text-[#52D6D0]`} />;
    case 'pdf':
    case 'document':
      return <FileText className={`${className} text-[#648BFF]`} />;
    case 'image':
      return <ImageIcon className={`${className} text-[#52D6D0]`} />;
    case 'video':
      return <Video className={`${className} text-[#9275E8]`} />;
    case 'audio':
      return <Music className={`${className} text-[#9275E8]`} />;
    case 'spreadsheet':
      return <FileSpreadsheet className={`${className} text-[#52D6D0]`} />;
    case 'presentation':
      return <Presentation className={`${className} text-[#648BFF]`} />;
    case 'archive':
      return <Archive className={`${className} text-[#929BAA]`} />;
    default:
      return <File className={`${className} text-[#929BAA]`} />;
  }
}

interface CardActionHandlers {
  isFavorite: (id: string) => boolean;
  onOpen: (item: LibraryItem) => void;
  onDownload: (item: LibraryItem) => void;
  onToggleFavorite: (item: LibraryItem) => void;
  onShare: (item: LibraryItem) => void;
}

export function FolderCard({
  item,
  isFavorite,
  onOpen,
  onToggleFavorite,
  onShare,
}: Omit<CardActionHandlers, 'isFavorite' | 'onDownload'> & {
  item: LibraryItem;
  isFavorite: boolean;
}) {
  const pathText = item.path && item.path.length > 0 ? item.path.join(' / ') : null;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      className="group relative flex flex-col justify-between rounded-xl border border-[#293243]/90 bg-[#151A24] p-4 shadow-[inset_0_1px_0_0_rgba(244,246,250,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#52D6D0]/55 hover:bg-[#1B2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] cursor-pointer"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#293243] bg-[#0D111A] transition-colors group-hover:border-[#52D6D0]/40">
          <Folder className="h-5 w-5 text-[#52D6D0]" />
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item);
            }}
            aria-label={isFavorite ? 'Remover pasta dos favoritos' : 'Favoritar pasta'}
            title={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10 ${
              isFavorite
                ? 'text-[#52D6D0] hover:bg-[#0D111A]'
                : 'text-[#929BAA] hover:bg-[#0D111A] hover:text-[#F4F6FA]'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShare(item);
            }}
            aria-label="Copiar link da pasta"
            title="Copiar link"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#929BAA] transition-colors hover:bg-[#0D111A] hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3.5 min-w-0">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#F4F6FA] [overflow-wrap:anywhere] group-hover:text-[#52D6D0] transition-colors">
          {item.name}
        </h3>
        {pathText && (
          <p className="mt-1 truncate text-xs text-[#929BAA]/80" title={pathText}>
            {pathText}
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#293243]/60 pt-2.5 text-xs text-[#929BAA]">
        <span>
          Pasta{item.updatedAt ? ` · ${item.updatedAt.split(' ')[0]}` : ''}
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-[#929BAA] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#52D6D0]">
          Abrir
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </article>
  );
}

export function FileCard({
  item,
  isFavorite,
  onOpen,
  onDownload,
  onToggleFavorite,
  onShare,
}: Omit<CardActionHandlers, 'isFavorite'> & {
  item: LibraryItem;
  isFavorite: boolean;
}) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const catMeta = CATEGORY_MAP[item.category];
  const shouldShowImageThumb =
    Boolean(item.thumbnailUrl) &&
    !thumbFailed &&
    (item.category === 'image' || item.category === 'pdf' || item.previewKind === 'pdf');

  const pathText = item.path && item.path.length > 0 ? item.path.join(' / ') : null;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#293243]/90 bg-[#151A24] shadow-[inset_0_1px_0_0_rgba(244,246,250,0.03)] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#648BFF]/55 hover:bg-[#1B2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] cursor-pointer"
    >
      {/* Zona visual superior (prévia real ou representação tipográfica limpa) */}
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#293243]/70 bg-[#0D111A]">
        {shouldShowImageThumb ? (
          <img
            src={item.thumbnailUrl!}
            alt={`Prévia de ${item.name}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setThumbFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_top_right,rgba(100,139,255,0.08),transparent_55%)] px-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#293243] bg-[#151A24]">
              <CategoryIcon category={item.category} className="h-5 w-5" />
            </div>
            <span className="font-mono-tabular text-[11px] font-medium tracking-wider text-[#929BAA]">
              {catMeta.shortCode}
            </span>
          </div>
        )}

        {/* Botão rápido de favoritar no canto superior */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item);
          }}
          aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          title={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
          className={`absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-lg border backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] ${
            isFavorite
              ? 'border-[#52D6D0]/50 bg-[#08090D]/80 text-[#52D6D0]'
              : 'border-[#293243]/90 bg-[#08090D]/75 text-[#929BAA] hover:text-[#F4F6FA]'
          }`}
        >
          <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Corpo do card */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-[14px] font-semibold leading-snug text-[#F4F6FA] [overflow-wrap:anywhere] group-hover:text-[#648BFF] transition-colors">
            {item.name}
          </h3>
          {pathText && (
            <p className="mt-1 truncate text-xs text-[#929BAA]/75" title={pathText}>
              {pathText}
            </p>
          )}
        </div>

        <div className="mt-3.5 space-y-2.5">
          {/* Metadados em texto limpo sem pílulas */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#929BAA]">
            <span className="font-medium text-[#F4F6FA]/85">{item.typeLabel}</span>
            {item.size && (
              <>
                <span aria-hidden="true" className="text-[#293243]">·</span>
                <span className="font-mono-tabular">{item.size}</span>
              </>
            )}
            {item.updatedAt && (
              <>
                <span aria-hidden="true" className="text-[#293243]">·</span>
                <span className="font-mono-tabular">{item.updatedAt.split(' ')[0]}</span>
              </>
            )}
          </div>

          {/* Barra de ações */}
          <div className="flex items-center justify-between border-t border-[#293243]/60 pt-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(item);
              }}
              className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#929BAA] transition-colors hover:bg-[#0D111A] hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{item.hasPreview ? 'Visualizar' : 'Detalhes'}</span>
            </button>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onShare(item);
                }}
                aria-label="Copiar link"
                title="Copiar link"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#929BAA] transition-colors hover:bg-[#0D111A] hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10"
              >
                <Share2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDownload(item);
                }}
                aria-label={`Baixar ${item.name}`}
                title="Baixar arquivo"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#648BFF] transition-colors hover:bg-[#648BFF]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function CompactListRow({
  item,
  isFavorite,
  onOpen,
  onDownload,
  onToggleFavorite,
  onShare,
}: Omit<CardActionHandlers, 'isFavorite'> & {
  item: LibraryItem;
  isFavorite: boolean;
}) {
  const isFolder = item.type === 'folder';
  const pathText = item.path && item.path.length > 0 ? item.path.join(' / ') : null;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      className="group flex items-center justify-between gap-3 rounded-xl border border-[#293243]/90 bg-[#151A24] px-3.5 py-2.5 shadow-[inset_0_1px_0_0_rgba(244,246,250,0.03)] transition-colors duration-150 hover:border-[#648BFF]/55 hover:bg-[#1B2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] cursor-pointer sm:px-4"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#293243] bg-[#0D111A]">
          <CategoryIcon category={item.category} className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="line-clamp-2 text-sm font-medium leading-snug text-[#F4F6FA] [overflow-wrap:anywhere] group-hover:text-[#648BFF] transition-colors sm:line-clamp-1 sm:truncate">
              {item.name}
            </h3>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#929BAA]">
            <span>{item.typeLabel}</span>
            {item.size && (
              <>
                <span aria-hidden="true" className="text-[#293243]">·</span>
                <span className="font-mono-tabular">{item.size}</span>
              </>
            )}
            {item.updatedAt && (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-[#293243]">·</span>
                <span className="hidden sm:inline font-mono-tabular">{item.updatedAt}</span>
              </>
            )}
            {pathText && (
              <>
                <span aria-hidden="true" className="text-[#293243]">·</span>
                <span className="max-w-full truncate text-[#929BAA]/75">{pathText}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Ações em linha com área de toque confortável */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item);
          }}
          aria-label={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
          title={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10 ${
            isFavorite
              ? 'text-[#52D6D0] hover:bg-[#0D111A]'
              : 'text-[#929BAA] hover:bg-[#0D111A] hover:text-[#F4F6FA]'
          }`}
        >
          <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onShare(item);
          }}
          aria-label="Copiar link"
          title="Copiar link"
          className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#929BAA] transition-colors hover:bg-[#0D111A] hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF]"
        >
          <Share2 className="h-4 w-4" />
        </button>

        {!isFolder ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDownload(item);
            }}
            aria-label={`Baixar ${item.name}`}
            title="Baixar"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#648BFF] transition-colors hover:bg-[#648BFF]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10"
          >
            <Download className="h-4 w-4" />
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex h-11 w-10 items-center justify-center text-[#929BAA] group-hover:text-[#52D6D0] sm:h-10"
          >
            <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </article>
  );
}
