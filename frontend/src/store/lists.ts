'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface IdList {
  ids: string[];
  toggle: (id: string) => void;
  has: (id: string) => boolean;
  remove: (id: string) => void;
  clear: () => void;
}

const makeList = (name: string, max: number) =>
  create<IdList>()(
    persist(
      (set, get) => ({
        ids: [],
        toggle: (id) =>
          set((s) => ({
            ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id].slice(-max),
          })),
        has: (id) => get().ids.includes(id),
        remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
        clear: () => set({ ids: [] }),
      }),
      { name },
    ),
  );

/** Favoris sans compte (synchronisés avec le compte à l’étape 3b). */
export const useFavorites = makeList('ztech-favorites', 200);
/** Comparateur : 3 produits maximum (les plus anciens sortent). */
export const useCompare = makeList('ztech-compare', 3);
