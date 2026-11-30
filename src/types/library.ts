export type ItemCategory =
  | 'folder'
  | 'pdf'
  | 'document'
  | 'image'
  | 'video'
  | 'audio'
  | 'spreadsheet'
  | 'presentation'
  | 'archive'
  | 'other';

export type PreviewKind = 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'none';

export type SortOption = 'name_asc' | 'name_desc' | 'modified_desc' | 'size_desc';

export type ViewMode = 'grid' | 'list';

export type SearchScope = 'global' | 'folder';

export type ActiveSection = 'browse' | 'updates' | 'favorites';

export interface BreadcrumbNode {
  id: string;
  name: string;
}

export interface LibraryItem {
  id: string;
  name: string;
  type: 'folder' | 'file';
  category: ItemCategory;
  mimeType: string;
  typeLabel: string;
  sizeBytes: number | null;
  size: string;
  createdTime?: string | null;
  createdAt?: string;
  modifiedTime: string | null;
  updatedAt: string;
  previewKind: PreviewKind;
  hasPreview: boolean;
  hasThumbnail: boolean;
  thumbnailUrl: string | null;
  previewUrl: string | null;
  downloadUrl: string | null;
  driveUrl: string | null;
  dimensions: string | null;
  path?: string[];
}

export interface LibraryInfo {
  configured: boolean;
  id?: string;
  rootFolderId?: string;
  name: string;
  timeZone: string;
  updatedAt?: string;
  message?: string;
}

export interface FolderResponse {
  folder: {
    id: string;
    name: string;
    ancestors: BreadcrumbNode[];
  };
  folders: LibraryItem[];
  files: LibraryItem[];
  items: LibraryItem[];
  nextPageToken: string | null;
  counts: {
    folders: number;
    files: number;
    total: number;
  };
  categoriesPresent: ItemCategory[];
  fetchedAt: string;
}

export interface SearchResponse {
  query: string;
  scope: SearchScope;
  folderId: string;
  results: LibraryItem[];
  total: number;
  nextPageToken: string | null;
  categoriesPresent: ItemCategory[];
}

export interface UpdatesResponse {
  updates: LibraryItem[];
  total: number;
  fetchedAt: string;
}
