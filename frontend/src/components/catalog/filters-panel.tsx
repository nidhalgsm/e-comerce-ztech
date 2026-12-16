'use client';

import { useState } from 'react';
import type { Filters } from '@/lib/types';
import { cn } from '@/lib/utils';
import { T, useT } from '@/lib/i18n/client';
import { useQueryParams } from './use-query-params';

function Group({
  title,
  children,
  open = true,
}: {
  title: string;
  children: React.ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="group border-t border-[#ececec] px-5 py-4">
      <summary className="flex min-h-7 cursor-pointer list-none items-center justify-between text-[15px] font-semibold">
        {title}
        <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180">
          ⌄
        </span>
      </summary>
      <div className="flex flex-col gap-1 pt-3">{children}</div>
    </details>
  );
}

function Check({
  checked,
  onChange,
  label,
  count,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  count?: number;
}) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="accent-brand-dark size-[18px]"
      />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-muted text-[13px]">{count}</span>}
    </label>
  );
}

function Chip({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onChange}
      className={cn(
        'h-10 rounded-full border px-3.5 text-[13px] font-medium',
        checked ? 'border-brand-dark bg-brand-soft text-brand-darker' : 'hover:border-ink border-[#ddd]',
      )}
    >
      {label}
    </button>
  );
}

/** Filtres (colonne de gauche sur ordinateur, panneau sur mobile). */
export function FiltersPanel({ filters, hideBrands }: { filters: Filters; hideBrands?: boolean }) {
  const t = useT();
  const { params, list, update, toggleInList } = useQueryParams();
  const [min, setMin] = useState(params.get('min') ?? '');
  const [max, setMax] = useState(params.get('max') ?? '');
  const has = (key: string, v: string) => list(key).includes(v);

  return (
    <div>
      <Group title={t('Prix (DT)')}>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ min: min || null, max: max || null });
          }}
        >
          <label className="sr-only" htmlFor="pmin">
            <T>{'Prix minimum'}</T>
          </label>
          <input
            id="pmin"
            inputMode="numeric"
            value={min}
            onChange={(e) => setMin(e.target.value.replace(/[^\d]/g, ''))}
            placeholder={filters.price.min ? String(Math.floor(filters.price.min)) : t('Min')}
            className="h-[42px] w-full min-w-0 rounded-[10px] border border-[#d4d4d8] px-3 text-sm"
          />
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="pmax">
            <T>{'Prix maximum'}</T>
          </label>
          <input
            id="pmax"
            inputMode="numeric"
            value={max}
            onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, ''))}
            placeholder={filters.price.max ? String(Math.ceil(filters.price.max)) : t('Max')}
            className="h-[42px] w-full min-w-0 rounded-[10px] border border-[#d4d4d8] px-3 text-sm"
          />
          <button
            type="submit"
            className="bg-ink h-[42px] rounded-[10px] px-3 text-sm font-semibold text-white"
          >
            <T>{'OK'}</T>
          </button>
        </form>
      </Group>

      {!hideBrands && filters.brands.length > 0 && (
        <Group title={t('Marque')}>
          {filters.brands.map((b) => (
            <Check
              key={b.slug}
              label={b.name}
              count={b.count}
              checked={has('brands', b.slug)}
              onChange={() => toggleInList('brands', b.slug)}
            />
          ))}
        </Group>
      )}

      {filters.storage.length > 0 && (
        <Group title={t('Stockage')}>
          <div className="flex flex-wrap gap-2">
            {filters.storage.map((s) => (
              <Chip
                key={s}
                label={s >= 1024 ? `${s / 1024} To` : `${s} Go`}
                checked={has('storage', String(s))}
                onChange={() => toggleInList('storage', String(s))}
              />
            ))}
          </div>
        </Group>
      )}

      {filters.ram.length > 0 && (
        <Group title={t('Mémoire RAM')}>
          <div className="flex flex-wrap gap-2">
            {filters.ram.map((r) => (
              <Chip
                key={r}
                label={`${r} Go`}
                checked={has('ram', String(r))}
                onChange={() => toggleInList('ram', String(r))}
              />
            ))}
          </div>
        </Group>
      )}

      {filters.colors.length > 0 && (
        <Group title={t('Couleur')}>
          <div className="flex flex-wrap gap-1">
            {filters.colors.map((c) => {
              const on = has('colors', c.name);
              return (
                <button
                  key={c.name}
                  type="button"
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={on}
                  onClick={() => toggleInList('colors', c.name)}
                  className={cn(
                    'grid size-11 place-items-center rounded-full border-2',
                    on ? 'border-brand' : 'border-transparent',
                  )}
                >
                  <span
                    className="size-[30px] rounded-full border border-[#d4d4d8]"
                    style={{ background: c.hex ?? '#ddd' }}
                  />
                </button>
              );
            })}
          </div>
        </Group>
      )}

      <Group title={t('Disponibilité')}>
        <Check
          label={t('En stock')}
          count={filters.in_stock}
          checked={params.get('availability') === 'en_stock'}
          onChange={() =>
            update({ availability: params.get('availability') === 'en_stock' ? null : 'en_stock' })
          }
        />
        <Check
          label={t('En arrivage')}
          count={filters.arriving}
          checked={params.get('availability') === 'en_arrivage'}
          onChange={() =>
            update({ availability: params.get('availability') === 'en_arrivage' ? null : 'en_arrivage' })
          }
        />
      </Group>

      <Group title={t('Réseau')} open={false}>
        <Check
          label="5G"
          checked={params.get('network') === '5g'}
          onChange={() => update({ network: params.get('network') === '5g' ? null : '5g' })}
        />
        <Check
          label="4G"
          checked={params.get('network') === '4g'}
          onChange={() => update({ network: params.get('network') === '4g' ? null : '4g' })}
        />
      </Group>

      <Group title={t('Promotions')} open={false}>
        <Check
          label={t('Seulement les promos')}
          checked={params.get('promo') === '1'}
          onChange={() => update({ promo: params.get('promo') === '1' ? null : '1' })}
        />
      </Group>
    </div>
  );
}
