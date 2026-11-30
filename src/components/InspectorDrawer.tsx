import {
  Download,
  ExternalLink,
  FileWarning,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LibraryItem } from '../types/library';
import { CategoryIcon } from './MediaCards';

interface InspectorDrawerProps {
  item: LibraryItem | null;
  isFavorite: boolean;
  onClose: () => void;
  onDownload: (item: LibraryItem) => void;
  onToggleFavorite: (item: LibraryItem) => void;
  onShare: (item: LibraryItem) => void;
}

export function InspectorDrawer({
  item,
  isFavorite,
  onClose,
  onDownload,
  onToggleFavorite,
  onShare,
}: InspectorDrawerProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    setTextContent(null);
    setPreviewError(false);

    if (!item || item.previewKind !== 'text' || !item.previewUrl) return;

    const controller = new AbortController();
    fetch(item.previewUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Falha ao carregar texto');
        const txt = await res.text();
        setTextContent(txt.slice(0, 60_000));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setPreviewError(true);
      });

    return () => controller.abort();
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const pathDisplay = item.path && item.path.length > 0 ? item.path.join(' / ') : 'Acervo atual';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      {/* Fundo escurecido */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#08090D]/75 backdrop-blur-xs transition-opacity"
      />

      {/* Painel deslizante usando 100dvh para nunca cortar no navegador mobile */}
      <aside className="relative z-10 flex h-[100dvh] w-full max-w-xl flex-col border-l border-[#293243] bg-[#0D111A] shadow-2xl">
        {/* Cabeçalho do painel */}
        <div className="flex items-start justify-between gap-3 border-b border-[#293243] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#293243] bg-[#151A24]">
              <CategoryIcon category={item.category} className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="inspector-title"
                className="line-clamp-2 font-display text-base font-semibold leading-snug text-[#F4F6FA] [overflow-wrap:anywhere] sm:line-clamp-1 sm:truncate sm:text-lg"
                title={item.name}
              >
                {item.name}
              </h2>
              <p className="mt-0.5 truncate text-xs text-[#929BAA]">
                {item.typeLabel}
                {item.size ? ` · ${item.size}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel de detalhes"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#293243] bg-[#151A24] text-[#929BAA] transition-colors hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] sm:h-10 sm:w-10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corpo rolável com prévia real e metadados */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-6">
          {/* Área de prévia */}
          <div className="overflow-hidden rounded-xl border border-[#293243] bg-[#08090D]">
            {previewError || item.previewKind === 'none' || !item.previewUrl ? (
              <div className="flex flex-col items-center justify-center gap-3 px-5 py-10 text-center sm:px-6 sm:py-12">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#293243] bg-[#151A24]">
                  {previewError ? (
                    <FileWarning className="h-5 w-5 text-[#929BAA]" />
                  ) : (
                    <CategoryIcon category={item.category} className="h-5 w-5" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#F4F6FA]">
                    {previewError
                      ? 'Prévia indisponível neste momento'
                      : 'Prévia inline não suportada para este formato'}
                  </p>
                  <p className="text-xs text-[#929BAA]">
                    Utilize o botão de download abaixo para acessar o arquivo original completo.
                  </p>
                </div>
              </div>
            ) : item.previewKind === 'image' ? (
              <div className="flex max-h-[260px] items-center justify-center bg-[#08090D] p-2 sm:max-h-[380px]">
                <img
                  src={item.previewUrl}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewError(true)}
                  className="max-h-[240px] w-auto rounded-lg object-contain sm:max-h-[360px]"
                />
              </div>
            ) : item.previewKind === 'pdf' ? (
              <iframe
                src={item.previewUrl}
                title={`Prévia de ${item.name}`}
                className="h-[46dvh] min-h-[260px] max-h-[400px] w-full border-0 bg-[#151A24]"
              />
            ) : item.previewKind === 'video' ? (
              <video
                src={item.previewUrl}
                controls
                preload="metadata"
                onError={() => setPreviewError(true)}
                className="max-h-[260px] w-full bg-black sm:max-h-[360px]"
              />
            ) : item.previewKind === 'audio' ? (
              <div className="flex flex-col items-center gap-4 p-5 sm:p-6">
                <CategoryIcon category="audio" className="h-8 w-8" />
                <audio
                  src={item.previewUrl}
                  controls
                  preload="metadata"
                  onError={() => setPreviewError(true)}
                  className="w-full"
                />
              </div>
            ) : (
              <pre className="max-h-[260px] overflow-auto p-4 font-mono-tabular text-xs leading-relaxed text-[#F4F6FA]/90 whitespace-pre-wrap sm:max-h-[320px]">
                {textContent === null ? 'Carregando conteúdo...' : textContent}
              </pre>
            )}
          </div>

          {/* Ficha técnica do arquivo (empilha limpo no celular, duas colunas no desktop) */}
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#929BAA]">
              Informações do arquivo
            </h3>
            <dl className="divide-y divide-[#293243]/70 rounded-xl border border-[#293243] bg-[#151A24]">
              <div className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <dt className="shrink-0 text-xs text-[#929BAA] sm:text-sm">Nome</dt>
                <dd className="font-medium text-[#F4F6FA] [overflow-wrap:anywhere] sm:text-right">
                  {item.name}
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <dt className="shrink-0 text-xs text-[#929BAA] sm:text-sm">Formato</dt>
                <dd className="text-[#F4F6FA] sm:text-right">{item.typeLabel}</dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <dt className="shrink-0 text-xs text-[#929BAA] sm:text-sm">Tamanho</dt>
                <dd className="font-mono-tabular text-[#F4F6FA] sm:text-right">
                  {item.size || 'Documento na nuvem'}
                </dd>
              </div>
              {item.dimensions && (
                <div className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#929BAA] sm:text-sm">Dimensões</dt>
                  <dd className="font-mono-tabular text-[#F4F6FA] sm:text-right">
                    {item.dimensions}
                  </dd>
                </div>
              )}
              {item.createdAt && (
                <div className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#929BAA] sm:text-sm">Adicionado em</dt>
                  <dd className="font-mono-tabular text-[#52D6D0] sm:text-right">
                    {item.createdAt}
                  </dd>
                </div>
              )}
              <div className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <dt className="shrink-0 text-xs text-[#929BAA] sm:text-sm">Modificado em</dt>
                <dd className="font-mono-tabular text-[#F4F6FA] sm:text-right">
                  {item.updatedAt || 'Não informado'}
                </dd>
              </div>
              <div className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <dt className="shrink-0 text-xs text-[#929BAA] sm:text-sm">Localização</dt>
                <dd className="text-[#929BAA] [overflow-wrap:anywhere] sm:text-right">
                  {pathDisplay}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Rodapé com área segura inferior no celular */}
        <div className="border-t border-[#293243] bg-[#0D111A] px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center gap-2">
            {item.downloadUrl && (
              <button
                type="button"
                onClick={() => onDownload(item)}
                className="inline-flex h-11 min-w-[160px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#648BFF] px-4 text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#7A9CFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF]"
              >
                <Download className="h-4 w-4" />
                <span>Baixar arquivo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleFavorite(item)}
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF] ${
                isFavorite
                  ? 'border-[#52D6D0]/50 bg-[#52D6D0]/10 text-[#52D6D0]'
                  : 'border-[#293243] bg-[#151A24] text-[#F4F6FA] hover:bg-[#1B2230]'
              }`}
            >
              <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
              <span>{isFavorite ? 'Favoritado' : 'Favoritar'}</span>
            </button>

            <button
              type="button"
              onClick={() => onShare(item)}
              aria-label="Copiar link do arquivo"
              title="Copiar link"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#293243] bg-[#151A24] text-[#929BAA] transition-colors hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF]"
            >
              <Share2 className="h-4 w-4" />
            </button>

            {item.previewUrl && (
              <a
                href={item.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Abrir prévia em nova guia"
                title="Abrir em nova guia"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#293243] bg-[#151A24] text-[#929BAA] transition-colors hover:text-[#F4F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#648BFF]"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
