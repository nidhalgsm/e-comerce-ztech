'use client';

import { LayoutGrid, List, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import type { Filters } from '@/lib/types';
import { cn } from '@/lib/utils';
import { FiltersPanel } from './filters-panel';
import { T, useT } from '@/lib/i18n/client';
import { useQueryParams } from './use-query-params';

const FILTER_KEYS = ['brands', 'storage', 'ram', 'colors', 'availability', 'network', 'promo', 'min', 'max'];

/** Nombre de produits, filtres actifs, tri, produits par page, grille / liste. */
export function CatalogToolbar({
  total,
  filters,
  hideBrands,
}: {
  total: number;
  filters: Filters;
  hideBrands?: boolean;
}) {
  const t = useT();
  const { params, list, update, pending } = useQueryParams();
  const [sheet, setSheet] = useState(false);
  const view = params.get('view') === 'liste' ? 'liste' : 'grille';
  const brandName = (slug: string) => filters.brands.find((b) => b.slug === slug)?.name ?? slug;

  const chips: { label: string; remove: () => void }[] = [
    ...list('brands').map((b) => ({
      label: brandName(b),
      remove: () => update({ brands: list('brands').filter((x) => x !== b) }),
    })),
    ...list('storage').map((s) => ({
      label: `${s} Go`,
      remove: () => update({ storage: list('storage').filter((x) => x !== s) }),
    })),
    ...list('ram').map((r) => ({
      label: `RAM ${r} Go`,
      remove: () => update({ ram: list('ram').filter((x) => x !== r) }),
    })),
    ...list('colors').map((c) => ({
      label: c,
      remove: () => update({ colors: list('colors').filter((x) => x !== c) }),
    })),
  ];
  if (params.get('availability'))
    chips.push({
      label: params.get('availability') === 'en_stock' ? t('En stock') : t('En arrivage'),
      remove: () => update({ availability: null }),
    });
  if (params.get('network'))
    chips.push({ label: params.get('network')!.toUpperCase(), remove: () => update({ network: null }) });
  if (params.get('promo')) chips.push({ label: t('Promos'), remove: () => update({ promo: null }) });
  if (params.get('min') || params.get('max'))
    chips.push({
      label: `${params.get('min') ?? 0} – ${params.get('max') ?? '…'} DT`,
      remove: () => update({ min: null, max: null }),
    });

  const activeCount = FILTER_KEYS.filter((k) => params.get(k)).length;

  return (
    <div className={cn('flex flex-col gap-3', pending && 'opacity-70')}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="bg-ink flex h-9 items-center rounded-full px-3.5 text-[13px] font-semibold text-white">
          {total} <T>{'produit'}</T>
          {total > 1 ? 's' : ''}
        </span>
        <button
          type="button"
          onClick={() => setSheet(true)}
          className="border-ink flex h-11 items-center gap-2 rounded-[10px] border px-4 text-sm font-semibold lg:hidden"
        >
          <SlidersHorizontal className="size-[18px]" /> <T>{'Filtres'}</T>
          {activeCount ? ` (${activeCount})` : ''}
        </button>
        <div className="ms-auto flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-sm">
            <span className="max-sm:sr-only">
              <T>{'Trier par'}</T>
            </span>
            <select
              value={params.get('sort') ?? 'pertinence'}
              onChange={(e) => update({ sort: e.target.value === 'pertinence' ? null : e.target.value })}
              className="h-11 rounded-[10px] border border-[#d4d4d8] bg-white px-3"
            >
              <option value="pertinence">
                <T>{'Pertinence'}</T>
              </option>
              <option value="prix_asc">
                <T>{'Prix croissant'}</T>
              </option>
              <option value="prix_desc">
                <T>{'Prix décroissant'}</T>
              </option>
              <option value="nouveautes">
                <T>{'Nouveautés'}</T>
              </option>
              <option value="ventes">
                <T>{'Meilleures ventes'}</T>
              </option>
            </select>
          </label>
          <label className="hidden items-center gap-2 text-sm sm:flex">
            <span>
              <T>{'Par page'}</T>
            </span>
            <select
              value={params.get('perPage') ?? '12'}
              onChange={(e) => update({ perPage: e.target.value === '12' ? null : e.target.value })}
              className="h-11 rounded-[10px] border border-[#d4d4d8] bg-white px-3"
            >
              <option>12</option>
              <option>24</option>
              <option>48</option>
            </select>
          </label>
          <div
            role="group"
            aria-label={t('Affichage')}
            className="hidden overflow-hidden rounded-[10px] border border-[#d4d4d8] sm:flex"
          >
            <button
              type="button"
              aria-label={t('Grille')}
              aria-pressed={view === 'grille'}
              onClick={() => update({ view: null }, false)}
              className={cn(
                'grid h-[42px] w-11 place-items-center',
                view === 'grille' ? 'bg-ink text-white' : 'bg-white',
              )}
            >
              <LayoutGrid className="size-[18px]" />
            </button>
            <button
              type="button"
              aria-label={t('Liste')}
              aria-pressed={view === 'liste'}
              onClick={() => update({ view: 'liste' }, false)}
              className={cn(
                'grid h-[42px] w-11 place-items-center',
                view === 'liste' ? 'bg-ink text-white' : 'bg-white',
              )}
            >
              <List className="size-[18px]" />
            </button>
          </div>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <span
              key={c.label}
              className="bg-brand-soft text-brand-darker flex h-9 items-center gap-1 rounded-full pe-1 ps-3.5 text-[13px] font-medium"
            >
              {c.label}
              <button
                type="button"
                aria-label={`Retirer le filtre ${c.label}`}
                onClick={c.remove}
                className="grid size-7 place-items-center"
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])))}
            className="text-brand-dark min-h-9 px-2 text-[13px] font-semibold"
          >
            <T>{'Tout effacer'}</T>
          </button>
        </div>
      )}

      {sheet && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-black/45" onClick={() => setSheet(false)} />
          <div
            role="dialog"
            aria-label={t('Filtres')}
            className="absolute inset-x-0 top-[12vh] bottom-0 flex flex-col rounded-t-3xl bg-white"
          >
            <div className="flex items-center justify-between px-5 pt-3">
              <span className="font-display text-xl font-semibold">
                <T>{'Filtres'}</T>
              </span>
              <button
                type="button"
                aria-label={t('Fermer')}
                onClick={() => setSheet(false)}
                className="grid size-11 place-items-center"
              >
                <X className="size-6" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <FiltersPanel filters={filters} hideBrands={hideBrands} />
            </div>
            <div className="border-line border-t p-4">
              <button
                type="button"
                onClick={() => setSheet(false)}
                className="bg-brand-dark h-12 w-full rounded-[10px] font-semibold text-white"
              >
                <T>{'Voir'}</T> {total} <T>{'produit'}</T>
                {total > 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
