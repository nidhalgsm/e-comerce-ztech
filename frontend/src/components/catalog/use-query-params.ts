'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';

/** Lire / modifier les filtres dans l’adresse de la page (partageable, bouton retour du navigateur). */
export function useQueryParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean);

  const update = (changes: Record<string, string | string[] | null>, resetPage = true) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      const value = Array.isArray(v) ? v.join(',') : v;
      if (value) next.set(k, value);
      else next.delete(k);
    }
    if (resetPage) next.delete('page');
    const url = `${pathname}${next.size ? `?${next}` : ''}`;
    // Même adresse (ex. filtre réappliqué) : on relit quand même les produits
    start(() =>
      next.toString() === params.toString() ? router.refresh() : router.push(url, { scroll: false }),
    );
  };

  const toggleInList = (key: string, value: string) => {
    const current = list(key);
    update({ [key]: current.includes(value) ? current.filter((x) => x !== value) : [...current, value] });
  };

  return { params, list, update, toggleInList, pending };
}
