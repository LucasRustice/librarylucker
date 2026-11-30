import type {
  FolderResponse,
  LibraryInfo,
  LibraryItem,
  SearchResponse,
  SearchScope,
  SortOption,
  UpdatesResponse,
} from '../types/library';

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function fetchJson<T>(input: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(input, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  const contentType = response.headers.get('Content-Type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiError('INVALID_RESPONSE', 'Resposta inesperada do servidor.', response.status);
  }

  const data = await response.json();

  if (!response.ok) {
    const errCode = data?.error?.code || 'REQUEST_FAILED';
    const errMessage = data?.error?.message || 'Não foi possível completar a solicitação.';
    throw new ApiError(errCode, errMessage, response.status);
  }

  return data as T;
}

export function getLibraryInfo(signal?: AbortSignal): Promise<LibraryInfo> {
  return fetchJson<LibraryInfo>('/api/library', signal);
}

export function getRecentUpdates(
  options: { limit?: number; refresh?: boolean; signal?: AbortSignal } = {}
): Promise<UpdatesResponse> {
  const params = new URLSearchParams();
  if (options.limit) params.set('limit', String(options.limit));
  if (options.refresh) params.set('refresh', '1');
  const qs = params.toString();
  return fetchJson<UpdatesResponse>(`/api/updates${qs ? `?${qs}` : ''}`, options.signal);
}

export function getFolderContents(
  folderId: string,
  options: {
    pageToken?: string;
    pageSize?: number;
    sort?: SortOption;
    refresh?: boolean;
    signal?: AbortSignal;
  } = {}
): Promise<FolderResponse> {
  const params = new URLSearchParams();
  if (options.pageToken) params.set('pageToken', options.pageToken);
  if (options.pageSize) params.set('pageSize', String(options.pageSize));
  if (options.sort) params.set('sort', options.sort);
  if (options.refresh) params.set('refresh', '1');

  const query = params.toString();
  const url = `/api/folders/${encodeURIComponent(folderId)}${query ? `?${query}` : ''}`;
  return fetchJson<FolderResponse>(url, options.signal);
}

export function searchLibrary(
  query: string,
  options: {
    scope?: SearchScope;
    folderId?: string;
    pageToken?: string;
    signal?: AbortSignal;
  } = {}
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query });
  if (options.scope) params.set('scope', options.scope);
  if (options.folderId) params.set('folderId', options.folderId);
  if (options.pageToken) params.set('pageToken', options.pageToken);

  return fetchJson<SearchResponse>(`/api/search?${params.toString()}`, options.signal);
}

export function getFileMetadata(fileId: string, signal?: AbortSignal): Promise<{ item: LibraryItem }> {
  return fetchJson<{ item: LibraryItem }>(`/api/files/${encodeURIComponent(fileId)}`, signal);
}

export function triggerFileDownload(item: LibraryItem): void {
  if (!item.downloadUrl) return;
  const link = document.createElement('a');
  link.href = item.downloadUrl;
  link.download = item.name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
