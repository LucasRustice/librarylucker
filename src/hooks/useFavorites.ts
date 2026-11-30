import { useCallback, useEffect, useState } from 'react';
import type { LibraryItem } from '../types/library';

const STORAGE_KEY = 'lucker-library-favorites-v2';

function readStoredFavorites(): LibraryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.id === 'string') : [];
  } catch {
    return [];
  }
}

export function useFavorites() {
  const [favorites, setFavorites] = useState<LibraryItem[]>(() => readStoredFavorites());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Silencioso caso o armazenamento local esteja cheio ou restrito
    }
  }, [favorites]);

  const isFavorite = useCallback(
    (id: string) => favorites.some((fav) => fav.id === id),
    [favorites]
  );

  const toggleFavorite = useCallback((item: LibraryItem): boolean => {
    let added = false;
    setFavorites((prev) => {
      const exists = prev.some((fav) => fav.id === item.id);
      if (exists) {
        added = false;
        return prev.filter((fav) => fav.id !== item.id);
      }
      added = true;
      return [item, ...prev];
    });
    return added;
  }, []);

  const removeFavorite = useCallback((id: string) => {
    setFavorites((prev) => prev.filter((fav) => fav.id !== id));
  }, []);

  const clearFavorites = useCallback(() => {
    setFavorites([]);
  }, []);

  return {
    favorites,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    clearFavorites,
  };
}
