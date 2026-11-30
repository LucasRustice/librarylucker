import { CheckCircle2, ChevronDown, Info, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandMark } from './components/BrandMark';
import { ExplorerToolbar } from './components/ExplorerToolbar';
import { EmptyState, ErrorState, SetupGuideCard } from './components/FeedbackStates';
import { Header } from './components/Header';
import { HeroSearch } from './components/HeroSearch';
import { InspectorDrawer } from './components/InspectorDrawer';
import { CompactListRow, FileCard, FolderCard } from './components/MediaCards';
import { SkeletonGrid } from './components/SkeletonGrid';
import { UpdatesPanel } from './components/UpdatesPanel';
import { useFavorites } from './hooks/useFavorites';
import {
  ApiError,
  getFileMetadata,
  getFolderContents,
  getLibraryInfo,
  getRecentUpdates,
  searchLibrary,
  triggerFileDownload,
} from './services/api';
import type {
  ActiveSection,
  BreadcrumbNode,
  ItemCategory,
  LibraryInfo,
  LibraryItem,
  SearchScope,
  SortOption,
  ViewMode,
} from './types/library';
import { sortLibraryItems } from './utils/categories';

const VIEW_STORAGE_KEY = 'lucker-library-view-v2';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info';
}

export default function App() {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const folderAbortRef = useRef<AbortController | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  const [libraryInfo, setLibraryInfo] = useState<LibraryInfo | null>(null);
  const [activeSection, setActiveSection] = useState<ActiveSection>('browse');

  const [currentFolderId, setCurrentFolderId] = useState<string>('');
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbNode[]>([]);
  const [folderItems, setFolderItems] = useState<LibraryItem[]>([]);
  const [folderNextToken, setFolderNextToken] = useState<string | null>(null);

  const [recentUpdates, setRecentUpdates] = useState<LibraryItem[]>([]);
  const [isUpdatesLoading, setIsUpdatesLoading] = useState<boolean>(false);
  const [updatesError, setUpdatesError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchScope, setSearchScope] = useState<SearchScope>('global');
  const [searchResults, setSearchResults] = useState<LibraryItem[]>([]);
  const [searchNextToken, setSearchNextToken] = useState<string | null>(null);
  const [isSearchLoading, setIsSearchLoading] = useState<boolean>(false);

  const [selectedCategory, setSelectedCategory] = useState<ItemCategory | 'all'>('all');
  const [sortOption, setSortOption] = useState<SortOption>('name_asc');
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [inspectedItem, setInspectedItem] = useState<LibraryItem | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const { favorites, isFavorite, toggleFavorite, clearFavorites } = useFavorites();

  const showToast = useCallback((message: string, tone: 'success' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2600);
  }, []);

  const syncUrlParams = useCallback((folderId?: string, fileId?: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (folderId) {
        url.searchParams.set('folder', folderId);
      } else {
        url.searchParams.delete('folder');
      }
      if (fileId) {
        url.searchParams.set('file', fileId);
      } else {
        url.searchParams.delete('file');
      }
      window.history.pushState({ folderId, fileId }, '', url.toString());
    } catch {
      // Ignora em ambientes sem manipulação de histórico
    }
  }, []);

  const loadUpdates = useCallback(async (refresh = false) => {
    setIsUpdatesLoading(true);
    setUpdatesError(null);
    try {
      const data = await getRecentUpdates({ limit: 20, refresh });
      setRecentUpdates(data.updates);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Não foi possível carregar as atualizações recentes.';
      setUpdatesError(msg);
    } finally {
      setIsUpdatesLoading(false);
    }
  }, []);

  const loadFolder = useCallback(
    async (
      folderId: string,
      options: {
        sort?: SortOption;
        refresh?: boolean;
        appendToken?: string;
        pushHistory?: boolean;
      } = {}
    ) => {
      const isAppending = Boolean(options.appendToken);
      if (!isAppending) {
        folderAbortRef.current?.abort();
        folderAbortRef.current = new AbortController();
        if (options.refresh) {
          setIsRefreshing(true);
        } else {
          setIsLoading(true);
        }
        setErrorMessage(null);
      } else {
        setIsLoadingMore(true);
      }

      try {
        const data = await getFolderContents(folderId, {
          sort: options.sort || sortOption,
          refresh: options.refresh,
          pageToken: options.appendToken,
          signal: folderAbortRef.current?.signal,
        });

        setCurrentFolderId(data.folder.id);
        setBreadcrumbs(data.folder.ancestors);
        setFolderNextToken(data.nextPageToken);

        if (isAppending) {
          setFolderItems((prev) => {
            const existingIds = new Set(prev.map((i) => i.id));
            const merged = [...prev];
            for (const item of data.items) {
              if (!existingIds.has(item.id)) merged.push(item);
            }
            return merged;
          });
        } else {
          setFolderItems(data.items);
          setSelectedCategory('all');
        }

        if (options.pushHistory) {
          syncUrlParams(data.folder.id, null);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Não foi possível carregar o conteúdo desta pasta.';
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
        setIsRefreshing(false);
      }
    },
    [sortOption, syncUrlParams]
  );

  const initializeLibrary = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const info = await getLibraryInfo();
      setLibraryInfo(info);

      if (!info.configured || !info.id) {
        setIsLoading(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const urlFolder = params.get('folder');
      const urlFile = params.get('file');
      const targetFolder = urlFolder || info.id;

      await Promise.all([
        loadFolder(targetFolder, { pushHistory: false }),
        loadUpdates(false),
      ]);

      if (urlFile) {
        getFileMetadata(urlFile)
          .then((res) => setInspectedItem(res.item))
          .catch(() => {
            // Silencioso caso o arquivo de link direto não exista mais
          });
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Erro de conexão com o servidor da biblioteca.';
      setErrorMessage(msg);
      setIsLoading(false);
    }
  }, [loadFolder, loadUpdates]);

  useEffect(() => {
    initializeLibrary();
  }, [initializeLibrary]);

  useEffect(() => {
    const handlePopState = () => {
      if (!libraryInfo?.configured || !libraryInfo.id) return;
      const params = new URLSearchParams(window.location.search);
      const targetFolder = params.get('folder') || libraryInfo.id;
      loadFolder(targetFolder, { pushHistory: false });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [libraryInfo, loadFolder]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !isTyping)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (activeSection !== 'browse') return;

    if (!trimmed) {
      searchAbortRef.current?.abort();
      setSearchResults([]);
      setSearchNextToken(null);
      setIsSearchLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setIsSearchLoading(true);
      setErrorMessage(null);

      try {
        const res = await searchLibrary(trimmed, {
          scope: searchScope,
          folderId: searchScope === 'folder' ? currentFolderId : undefined,
          signal: controller.signal,
        });
        setSearchResults(res.results);
        setSearchNextToken(res.nextPageToken);
        setSelectedCategory('all');
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const msg =
          err instanceof ApiError ? err.message : 'Falha ao executar pesquisa no Drive.';
        setErrorMessage(msg);
      } finally {
        setIsSearchLoading(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [searchQuery, searchScope, currentFolderId, activeSection]);

  const isSearching = activeSection === 'browse' && searchQuery.trim().length > 0;
  const isAtRoot = breadcrumbs.length <= 1;

  const filteredUpdates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recentUpdates;
    return recentUpdates.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.typeLabel.toLowerCase().includes(q) ||
        (item.path && item.path.join(' ').toLowerCase().includes(q))
    );
  }, [recentUpdates, searchQuery]);

  const baseItems = useMemo(() => {
    if (activeSection === 'favorites') {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return favorites;
      return favorites.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.typeLabel.toLowerCase().includes(q) ||
          (item.path && item.path.join(' ').toLowerCase().includes(q))
      );
    }
    if (activeSection === 'updates') {
      return filteredUpdates;
    }
    return isSearching ? searchResults : folderItems;
  }, [activeSection, favorites, filteredUpdates, folderItems, isSearching, searchQuery, searchResults]);

  const availableCategories = useMemo(() => {
    const set = new Set<ItemCategory>();
    for (const item of baseItems) {
      set.add(item.category);
    }
    return Array.from(set);
  }, [baseItems]);

  const visibleItems = useMemo(() => {
    const filtered =
      selectedCategory === 'all'
        ? baseItems
        : baseItems.filter((item) => item.category === selectedCategory);
    return sortLibraryItems(filtered, sortOption);
  }, [baseItems, selectedCategory, sortOption]);

  const visibleFolders = useMemo(
    () => visibleItems.filter((item) => item.type === 'folder'),
    [visibleItems]
  );

  const visibleFiles = useMemo(
    () => visibleItems.filter((item) => item.type === 'file'),
    [visibleItems]
  );

  const currentFolderName =
    breadcrumbs.length > 0
      ? breadcrumbs[breadcrumbs.length - 1].name
      : libraryInfo?.name || 'Acervo Principal';

  const handleOpenItem = useCallback(
    (item: LibraryItem) => {
      if (item.type === 'folder') {
        setActiveSection('browse');
        setSearchQuery('');
        setSearchResults([]);
        loadFolder(item.id, { pushHistory: true });
      } else {
        setInspectedItem(item);
      }
    },
    [loadFolder]
  );

  const handleDownload = useCallback(
    (item: LibraryItem) => {
      if (item.type === 'folder') {
        showToast(
          'Pastas não são compactadas em lote. Abra a pasta para baixar arquivos individualmente.',
          'info'
        );
        return;
      }
      triggerFileDownload(item);
      showToast(`Iniciando download de "${item.name}"`);
    },
    [showToast]
  );

  const handleToggleFavorite = useCallback(
    (item: LibraryItem) => {
      const added = toggleFavorite(item);
      showToast(added ? 'Adicionado aos favoritos' : 'Removido dos favoritos');
    },
    [toggleFavorite, showToast]
  );

  const handleShare = useCallback(
    async (item: LibraryItem) => {
      try {
        const url = new URL(window.location.href);
        url.search = '';
        if (item.type === 'folder') {
          url.searchParams.set('folder', item.id);
        } else {
          if (currentFolderId) url.searchParams.set('folder', currentFolderId);
          url.searchParams.set('file', item.id);
        }
        await navigator.clipboard.writeText(url.toString());
        showToast('Link copiado para a área de transferência');
      } catch {
        showToast('Não foi possível copiar automaticamente', 'info');
      }
    },
    [currentFolderId, showToast]
  );

  const handleBack = useCallback(() => {
    if (activeSection === 'favorites' || activeSection === 'updates') {
      setActiveSection('browse');
      setSelectedCategory('all');
      return;
    }
    if (isSearching) {
      setSearchQuery('');
      return;
    }
    if (breadcrumbs.length > 1) {
      const parent = breadcrumbs[breadcrumbs.length - 2];
      loadFolder(parent.id, { pushHistory: true });
    }
  }, [activeSection, breadcrumbs, isSearching, loadFolder]);

  const handleBreadcrumbClick = useCallback(
    (index: number) => {
      const target = breadcrumbs[index];
      if (!target || index === breadcrumbs.length - 1) return;
      loadFolder(target.id, { pushHistory: true });
    },
    [breadcrumbs, loadFolder]
  );

  const handleSortChange = useCallback(
    (newSort: SortOption) => {
      setSortOption(newSort);
      if (activeSection === 'browse' && !isSearching && currentFolderId) {
        loadFolder(currentFolderId, { sort: newSort, pushHistory: false });
      }
    },
    [activeSection, currentFolderId, isSearching, loadFolder]
  );

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, mode);
    } catch {
      // Silencioso
    }
  }, []);

  const handleLoadMore = useCallback(async () => {
    if (isSearching && searchNextToken) {
      setIsLoadingMore(true);
      try {
        const res = await searchLibrary(searchQuery.trim(), {
          scope: searchScope,
          folderId: searchScope === 'folder' ? currentFolderId : undefined,
          pageToken: searchNextToken,
        });
        setSearchResults((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...res.results.filter((r) => !seen.has(r.id))];
        });
        setSearchNextToken(res.nextPageToken);
      } catch {
        showToast('Erro ao carregar mais resultados', 'info');
      } finally {
        setIsLoadingMore(false);
      }
      return;
    }

    if (!isSearching && folderNextToken && currentFolderId) {
      loadFolder(currentFolderId, { appendToken: folderNextToken });
    }
  }, [
    currentFolderId,
    folderNextToken,
    isSearching,
    loadFolder,
    searchNextToken,
    searchQuery,
    searchScope,
    showToast,
  ]);

  const canGoBack =
    activeSection === 'favorites' ||
    activeSection === 'updates' ||
    isSearching ||
    breadcrumbs.length > 1;

  const isNotConfigured = libraryInfo !== null && libraryInfo.configured === false;
  const activeBusy =
    activeSection === 'updates'
      ? isUpdatesLoading && recentUpdates.length === 0
      : isLoading || isSearchLoading;
  const hasMore =
    activeSection === 'browse' && (isSearching ? Boolean(searchNextToken) : Boolean(folderNextToken));

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-hidden text-[#F4F6FA]">
      <Header
        activeSection={activeSection}
        favoritesCount={favorites.length}
        updatesCount={recentUpdates.length}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setSelectedCategory('all');
          setErrorMessage(null);
        }}
        onResetToRoot={() => {
          setActiveSection('browse');
          setSearchQuery('');
          setSelectedCategory('all');
          if (libraryInfo?.id) {
            loadFolder(libraryInfo.id, { pushHistory: true });
          } else {
            initializeLibrary();
          }
        }}
        onFocusSearch={() => {
          searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.setTimeout(() => searchInputRef.current?.focus(), 120);
        }}
      />

      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 pb-16 sm:px-6 lg:px-8">
        <HeroSearch
          searchInputRef={searchInputRef}
          searchQuery={searchQuery}
          searchScope={searchScope}
          activeSection={activeSection}
          currentFolderName={currentFolderName}
          isAtRoot={isAtRoot}
          folderCount={visibleFolders.length}
          fileCount={visibleFiles.length}
          timeZone={libraryInfo?.timeZone || 'America/Sao_Paulo'}
          onSearchChange={setSearchQuery}
          onClearSearch={() => {
            setSearchQuery('');
            searchInputRef.current?.focus();
          }}
          onScopeChange={(scope) => setSearchScope(scope)}
        />

        {isNotConfigured ? (
          <div className="pt-10">
            <SetupGuideCard
              rootFolderId={libraryInfo?.rootFolderId || '1BF4wr1jUg4QcCw-iVNDPokMt9C-nCtOv'}
              onRetry={initializeLibrary}
            />
          </div>
        ) : (
          <>
            <ExplorerToolbar
              activeSection={activeSection}
              breadcrumbs={breadcrumbs}
              canGoBack={canGoBack}
              isSearching={isSearching}
              searchQuery={searchQuery}
              availableCategories={availableCategories}
              selectedCategory={selectedCategory}
              sortOption={sortOption}
              viewMode={viewMode}
              isRefreshing={isRefreshing}
              onBack={handleBack}
              onBreadcrumbClick={handleBreadcrumbClick}
              onCategoryChange={setSelectedCategory}
              onSortChange={handleSortChange}
              onRefresh={() => {
                if (currentFolderId) {
                  loadFolder(currentFolderId, { refresh: true });
                  loadUpdates(true);
                  showToast('Atualizando acervo...');
                }
              }}
              onViewModeChange={handleViewModeChange}
            />

            {/* Painel compacto de Atualizações recentes na tela inicial do Acervo */}
            {activeSection === 'browse' &&
              isAtRoot &&
              !isSearching &&
              selectedCategory === 'all' && (
                <div className="mb-8">
                  <UpdatesPanel
                    updates={recentUpdates}
                    isLoading={isUpdatesLoading}
                    error={updatesError}
                    mode="compact"
                    isFavorite={isFavorite}
                    onRefresh={() => {
                      loadUpdates(true);
                      showToast('Atualizações recarregadas');
                    }}
                    onOpenItem={handleOpenItem}
                    onDownload={handleDownload}
                    onToggleFavorite={handleToggleFavorite}
                    onViewAll={() => {
                      setActiveSection('updates');
                      setSelectedCategory('all');
                    }}
                  />
                </div>
              )}

            {/* Ação rápida de limpar favoritos quando houver itens salvos */}
            {activeSection === 'favorites' && favorites.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#929BAA]">
                <span>Itens salvos localmente neste navegador</span>
                <button
                  type="button"
                  onClick={() => {
                    clearFavorites();
                    showToast('Lista de favoritos limpa', 'info');
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#929BAA] transition-colors hover:bg-[#151A24] hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Limpar favoritos</span>
                </button>
              </div>
            )}

            {/* Conteúdo Principal */}
            {activeSection === 'updates' ? (
              <UpdatesPanel
                updates={filteredUpdates}
                isLoading={isUpdatesLoading}
                error={updatesError}
                mode="full"
                isFavorite={isFavorite}
                onRefresh={() => {
                  loadUpdates(true);
                  showToast('Atualizando lista de envios...');
                }}
                onOpenItem={handleOpenItem}
                onDownload={handleDownload}
                onToggleFavorite={handleToggleFavorite}
              />
            ) : activeBusy ? (
              <SkeletonGrid viewMode={viewMode} />
            ) : errorMessage ? (
              <ErrorState
                message={errorMessage}
                onRetry={() => {
                  if (currentFolderId) {
                    loadFolder(currentFolderId, { refresh: true });
                  } else {
                    initializeLibrary();
                  }
                }}
              />
            ) : visibleItems.length === 0 ? (
              activeSection === 'favorites' ? (
                <EmptyState
                  variant="favorites"
                  title={
                    searchQuery
                      ? 'Nenhum favorito encontrado'
                      : 'Sua lista de favoritos está vazia'
                  }
                  description={
                    searchQuery
                      ? 'Nenhum item salvo corresponde ao filtro digitado.'
                      : 'Clique no ícone de estrela em qualquer pasta ou arquivo para fixá-lo aqui.'
                  }
                  actionLabel="Explorar acervo"
                  onAction={() => {
                    setActiveSection('browse');
                    setSearchQuery('');
                  }}
                />
              ) : isSearching ? (
                <EmptyState
                  variant="search"
                  title="Nenhum resultado encontrado"
                  description={`Não encontramos arquivos ou pastas com "${searchQuery.trim()}"${
                    searchScope === 'folder' ? ' nesta pasta' : ' na biblioteca'
                  }.`}
                  actionLabel="Limpar pesquisa"
                  onAction={() => setSearchQuery('')}
                />
              ) : (
                <EmptyState
                  variant="folder"
                  title={
                    selectedCategory !== 'all'
                      ? 'Nenhum item nesta categoria'
                      : 'Esta pasta está vazia'
                  }
                  description={
                    selectedCategory !== 'all'
                      ? 'Tente selecionar outro filtro ou visualizar todos os arquivos da pasta.'
                      : 'Não há arquivos ou subpastas publicados neste diretório.'
                  }
                  actionLabel={
                    selectedCategory !== 'all'
                      ? 'Mostrar todos'
                      : !isAtRoot
                      ? 'Voltar um nível'
                      : undefined
                  }
                  onAction={
                    selectedCategory !== 'all'
                      ? () => setSelectedCategory('all')
                      : !isAtRoot
                      ? handleBack
                      : undefined
                  }
                />
              )
            ) : viewMode === 'list' ? (
              <div className="space-y-2">
                {visibleItems.map((item) => (
                  <CompactListRow
                    key={item.id}
                    item={item}
                    isFavorite={isFavorite(item.id)}
                    onOpen={handleOpenItem}
                    onDownload={handleDownload}
                    onToggleFavorite={handleToggleFavorite}
                    onShare={handleShare}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-8">
                {/* Seção de Pastas */}
                {visibleFolders.length > 0 && (
                  <section aria-label="Pastas">
                    <div className="mb-3 flex items-baseline justify-between">
                      <h2 className="font-display text-sm font-semibold tracking-wide text-[#929BAA] uppercase">
                        Pastas
                      </h2>
                      <span className="font-mono-tabular text-xs text-[#929BAA]">
                        {visibleFolders.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {visibleFolders.map((folder) => (
                        <FolderCard
                          key={folder.id}
                          item={folder}
                          isFavorite={isFavorite(folder.id)}
                          onOpen={handleOpenItem}
                          onToggleFavorite={handleToggleFavorite}
                          onShare={handleShare}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Seção de Arquivos */}
                {visibleFiles.length > 0 && (
                  <section aria-label="Arquivos">
                    <div className="mb-3 flex items-baseline justify-between">
                      <h2 className="font-display text-sm font-semibold tracking-wide text-[#929BAA] uppercase">
                        Arquivos
                      </h2>
                      <span className="font-mono-tabular text-xs text-[#929BAA]">
                        {visibleFiles.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {visibleFiles.map((file) => (
                        <FileCard
                          key={file.id}
                          item={file}
                          isFavorite={isFavorite(file.id)}
                          onOpen={handleOpenItem}
                          onDownload={handleDownload}
                          onToggleFavorite={handleToggleFavorite}
                          onShare={handleShare}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Paginação sob demanda */}
            {hasMore && !activeBusy && !errorMessage && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#293243] bg-[#151A24] px-6 text-sm font-medium text-[#F4F6FA] transition-colors hover:border-[#648BFF]/60 hover:bg-[#1B2230] disabled:opacity-50 sm:w-auto"
                >
                  <ChevronDown className={`h-4 w-4 ${isLoadingMore ? 'animate-bounce' : ''}`} />
                  <span>{isLoadingMore ? 'Carregando mais...' : 'Carregar mais itens'}</span>
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#293243]/70 bg-[#08090D]/90 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-[#929BAA] sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <span className="inline-flex items-center gap-2 font-medium text-[#F4F6FA]/90">
            <BrandMark className="h-5 w-5 shrink-0" />
            <span>Biblioteca Digital Lucker</span>
          </span>
          <span>Acervo servido sob demanda via Google Drive</span>
        </div>
      </footer>

      {/* Painel lateral de prévia e metadados */}
      <InspectorDrawer
        item={inspectedItem}
        isFavorite={inspectedItem ? isFavorite(inspectedItem.id) : false}
        onClose={() => setInspectedItem(null)}
        onDownload={handleDownload}
        onToggleFavorite={handleToggleFavorite}
        onShare={handleShare}
      />

      {/* Notificação discreta (Toast) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-2.5 rounded-xl border border-[#293243] bg-[#151A24]/95 px-4 py-3 text-sm text-[#F4F6FA] shadow-2xl backdrop-blur-md"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#52D6D0]" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#648BFF]" />
          )}
          <span className="min-w-0 break-words leading-snug">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
