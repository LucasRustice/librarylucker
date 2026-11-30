import { AlertTriangle, FolderOpen, KeyRound, RefreshCw, SearchX, Star } from 'lucide-react';

export function EmptyState({
  variant,
  title,
  description,
  actionLabel,
  onAction,
}: {
  variant: 'folder' | 'search' | 'favorites';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const Icon =
    variant === 'search' ? SearchX : variant === 'favorites' ? Star : FolderOpen;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#293243] bg-[#0D111A]/60 px-4 py-12 text-center sm:px-6 sm:py-16">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#293243] bg-[#151A24] text-[#52D6D0]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold text-[#F4F6FA] [overflow-wrap:anywhere]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#929BAA] [overflow-wrap:anywhere]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-lg border border-[#293243] bg-[#151A24] px-4 text-sm font-medium text-[#F4F6FA] transition-colors hover:border-[#648BFF]/60 hover:bg-[#1B2230] sm:h-10 sm:w-auto"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-[#293243] bg-[#151A24] px-4 py-10 text-center sm:px-6 sm:py-14"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold text-[#F4F6FA]">
        Não foi possível carregar este conteúdo
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#929BAA] [overflow-wrap:anywhere]">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#648BFF] px-4 text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#7A9CFF] sm:h-10 sm:w-auto"
      >
        <RefreshCw className="h-4 w-4" />
        <span>Tentar novamente</span>
      </button>
    </div>
  );
}

export function SetupGuideCard({
  rootFolderId,
  onRetry,
}: {
  rootFolderId: string;
  onRetry: () => void;
}) {
  return (
    <section className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[#293243] bg-[#151A24] p-4 sm:p-8">
      <div className="flex items-start gap-3.5 sm:gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#648BFF]/30 bg-[#648BFF]/10 text-[#648BFF] sm:h-11 sm:w-11">
          <KeyRound className="h-5 w-5" />
        </div>
        <div className="min-w-0 space-y-2">
          <h2 className="font-display text-lg font-semibold text-[#F4F6FA] sm:text-xl">
            Conecte sua Conta de Serviço do Google Drive
          </h2>
          <p className="text-sm leading-relaxed text-[#929BAA]">
            O servidor está ativo e pronto, mas ainda não encontrou a credencial privada da conta de serviço para consultar o acervo real da pasta principal.
          </p>
        </div>
      </div>

      <ol className="mt-6 space-y-3 border-t border-[#293243] pt-5 text-sm text-[#F4F6FA]/90">
        <li className="flex min-w-0 gap-3">
          <span className="shrink-0 font-mono-tabular text-xs font-semibold text-[#52D6D0]">01.</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            Compartilhe a pasta <span className="font-mono-tabular text-xs text-[#52D6D0] [overflow-wrap:anywhere]">{rootFolderId}</span> no Google Drive com o e-mail da sua Service Account (permissão de <strong>Leitor</strong>).
          </span>
        </li>
        <li className="flex min-w-0 gap-3">
          <span className="shrink-0 font-mono-tabular text-xs font-semibold text-[#52D6D0]">02.</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            Adicione o JSON da chave na variável privada <span className="font-mono-tabular text-xs text-[#648BFF] [overflow-wrap:anywhere]">GOOGLE_SERVICE_ACCOUNT_JSON</span> (nos Secrets do ambiente ou via <span className="font-mono-tabular text-xs">wrangler secret put</span> no Cloudflare).
          </span>
        </li>
      </ol>

      <div className="mt-6 flex items-center justify-end">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#648BFF] px-4 text-sm font-semibold text-[#08090D] transition-colors hover:bg-[#7A9CFF] sm:h-10 sm:w-auto"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Verificar conexão</span>
        </button>
      </div>
    </section>
  );
}
