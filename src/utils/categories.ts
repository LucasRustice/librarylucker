import type { ItemCategory, LibraryItem, SortOption } from '../types/library';

export interface CategoryMeta {
  key: ItemCategory;
  label: string;
  shortCode: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
}

export const CATEGORY_ORDER: ItemCategory[] = [
  'folder',
  'pdf',
  'document',
  'image',
  'video',
  'audio',
  'spreadsheet',
  'presentation',
  'archive',
  'other',
];

export const CATEGORY_MAP: Record<ItemCategory, CategoryMeta> = {
  folder: {
    key: 'folder',
    label: 'Pastas',
    shortCode: 'DIR',
    accentText: 'text-[#52D6D0]',
    accentBg: 'bg-[#52D6D0]/10',
    accentBorder: 'border-[#52D6D0]/25',
  },
  pdf: {
    key: 'pdf',
    label: 'PDFs',
    shortCode: 'PDF',
    accentText: 'text-[#648BFF]',
    accentBg: 'bg-[#648BFF]/10',
    accentBorder: 'border-[#648BFF]/25',
  },
  document: {
    key: 'document',
    label: 'Documentos',
    shortCode: 'DOC',
    accentText: 'text-[#648BFF]',
    accentBg: 'bg-[#648BFF]/10',
    accentBorder: 'border-[#648BFF]/25',
  },
  image: {
    key: 'image',
    label: 'Imagens',
    shortCode: 'IMG',
    accentText: 'text-[#52D6D0]',
    accentBg: 'bg-[#52D6D0]/10',
    accentBorder: 'border-[#52D6D0]/25',
  },
  video: {
    key: 'video',
    label: 'Vídeos',
    shortCode: 'VID',
    accentText: 'text-[#9275E8]',
    accentBg: 'bg-[#9275E8]/10',
    accentBorder: 'border-[#9275E8]/25',
  },
  audio: {
    key: 'audio',
    label: 'Áudios',
    shortCode: 'AUD',
    accentText: 'text-[#9275E8]',
    accentBg: 'bg-[#9275E8]/10',
    accentBorder: 'border-[#9275E8]/25',
  },
  spreadsheet: {
    key: 'spreadsheet',
    label: 'Planilhas',
    shortCode: 'XLS',
    accentText: 'text-[#52D6D0]',
    accentBg: 'bg-[#52D6D0]/10',
    accentBorder: 'border-[#52D6D0]/25',
  },
  presentation: {
    key: 'presentation',
    label: 'Apresentações',
    shortCode: 'PPT',
    accentText: 'text-[#648BFF]',
    accentBg: 'bg-[#648BFF]/10',
    accentBorder: 'border-[#648BFF]/25',
  },
  archive: {
    key: 'archive',
    label: 'Compactados',
    shortCode: 'ZIP',
    accentText: 'text-[#929BAA]',
    accentBg: 'bg-[#929BAA]/10',
    accentBorder: 'border-[#929BAA]/25',
  },
  other: {
    key: 'other',
    label: 'Outros',
    shortCode: 'ARQ',
    accentText: 'text-[#929BAA]',
    accentBg: 'bg-[#929BAA]/10',
    accentBorder: 'border-[#929BAA]/25',
  },
};

export function sortLibraryItems(items: LibraryItem[], sort: SortOption): LibraryItem[] {
  const copy = [...items];
  copy.sort((a, b) => {
    // Mantém pastas agrupadas antes dos arquivos
    if (a.type !== b.type) {
      return a.type === 'folder' ? -1 : 1;
    }

    if (sort === 'name_desc') {
      return b.name.localeCompare(a.name, 'pt-BR', { sensitivity: 'base', numeric: true });
    }

    if (sort === 'modified_desc') {
      const ta = a.modifiedTime ? Date.parse(a.modifiedTime) : 0;
      const tb = b.modifiedTime ? Date.parse(b.modifiedTime) : 0;
      if (tb !== ta) return tb - ta;
    }

    if (sort === 'size_desc') {
      const sa = a.sizeBytes ?? -1;
      const sb = b.sizeBytes ?? -1;
      if (sb !== sa) return sb - sa;
    }

    return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base', numeric: true });
  });
  return copy;
}
