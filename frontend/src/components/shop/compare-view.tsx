'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X } from 'lucide-react';
import { api } from '@/lib/api';
import type { ProductCompare } from '@/lib/types-extra';
import { useCompare } from '@/store/lists';
import { useHydrated } from '@/lib/use-hydrated';
import { formatDT } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { T, useT } from '@/lib/i18n/client';
import { PhonePlaceholder } from '@/components/ui/phone-placeholder';

const go = (n: number[]) => n.map((x) => (x >= 1024 ? `${x / 1024} To` : `${x} Go`)).join(' / ') || '—';

export function CompareView() {
  const t = useT();
  const hydrated = useHydrated();
  const { ids, remove } = useCompare();
  const [items, setItems] = useState<ProductCompare[] | null>(null);
  const [diffOnly, setDiffOnly] = useState(false);
  const key = ids.join(',');

  useEffect(() => {
    if (!hydrated) return;
    if (!key) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setItems([]);
      return;
    }
    api<ProductCompare[]>(`/products/by-ids?ids=${key}`)
      .then(setItems)
      .catch(() => setItems([]));
  }, [key, hydrated]);

  if (!hydrated || items === null) return <div className="bg-surface h-72 animate-pulse rounded-2xl" />;
  if (!items.length) {
    return (
      <div className="border-line flex flex-col items-center gap-3.5 rounded-[14px] border px-6 py-16 text-center">
        <h2 className="text-2xl font-semibold">
          <T>{'Aucun produit à comparer'}</T>
        </h2>
        <p className="text-[#555]">
          <T>{'Ajoutez jusqu’à 3 produits avec le bouton « Comparer » sur les fiches produit.'}</T>
        </p>
        <Link href="/categorie/smartphones" className={buttonVariants()}>
          <T>{'Voir les smartphones'}</T>
        </Link>
      </div>
    );
  }

  const specKeys = [...new Set(items.flatMap((p) => Object.keys(p.specs ?? {})))];
  const rows: [string, (p: ProductCompare) => React.ReactNode, (p: ProductCompare) => string][] = [
    [t('Prix'), (p) => formatDT(p.price), (p) => String(p.price)],
    [t('Marque'), (p) => p.brand ?? '—', (p) => p.brand ?? ''],
    [t('Stockage'), (p) => go(p.storages), (p) => p.storages.join()],
    [t('Mémoire RAM'), (p) => go(p.rams), (p) => p.rams.join()],
    [t('Couleurs'), (p) => p.colors.join(', ') || '—', (p) => p.colors.join()],
    [
      '5G',
      (p) =>
        p.has5g ? (
          <span className="text-success font-semibold">
            <T>{'✓ Oui'}</T>
          </span>
        ) : (
          t('Non')
        ),
      (p) => String(p.has5g),
    ],
    ...specKeys.map((k): [string, (p: ProductCompare) => React.ReactNode, (p: ProductCompare) => string] => [
      k,
      (p) => p.specs?.[k] || '—',
      (p) => p.specs?.[k] ?? '',
    ]),
    [t('Garantie'), (p) => p.warranty ?? '—', (p) => p.warranty ?? ''],
    [
      t('Disponibilité'),
      (p) => (p.status === 'arriving' ? t('En arrivage') : p.inStock ? t('En stock') : t('Rupture')),
      (p) => `${p.status}${p.inStock}`,
    ],
  ];
  const shown = diffOnly ? rows.filter(([, , key]) => new Set(items.map(key)).size > 1) : rows;
  const col = `${Math.floor(75 / items.length)}%`;

  return (
    <div className="flex flex-col gap-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-start text-[15px]">
        <input
          type="checkbox"
          checked={diffOnly}
          onChange={(e) => setDiffOnly(e.target.checked)}
          className="accent-brand-dark size-5"
        />
        <T>{'Afficher seulement les différences'}</T>
      </label>
      <div className="overflow-x-auto rounded-[14px] border border-[#ececec]">
        <table className="w-full min-w-[640px] border-collapse text-[15px]">
          <thead>
            <tr>
              <th
                scope="col"
                style={{ width: '25%' }}
                className="text-muted p-4 text-start align-bottom text-sm font-medium"
              >
                {items.length} <T>{'produit'}</T>
                {items.length > 1 ? 's' : ''} <T>{'comparé'}</T>
                {items.length > 1 ? 's' : ''}
              </th>
              {items.map((p) => (
                <th
                  key={p.id}
                  scope="col"
                  style={{ width: col }}
                  className="p-4 text-start align-top font-normal"
                >
                  <div className="flex flex-col items-start gap-2.5">
                    <div className="bg-surface relative grid h-[150px] w-full place-items-center rounded-xl">
                      {p.image ? (
                        <Image src={p.image} alt="" fill sizes="240px" className="object-contain p-3" />
                      ) : (
                        <PhonePlaceholder className="h-20" />
                      )}
                      <button
                        type="button"
                        aria-label={`Retirer ${p.name}`}
                        onClick={() => remove(p.id)}
                        className="absolute top-1.5 end-1.5 grid size-9 place-items-center rounded-full bg-white"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                    <span className="text-brand-dark text-xs font-bold tracking-wider uppercase">
                      {p.brand}
                    </span>
                    <Link
                      href={`/produit/${p.slug}`}
                      className="hover:text-brand-dark text-[17px] font-semibold"
                    >
                      {p.name}
                    </Link>
                    <Link href={`/produit/${p.slug}`} className={buttonVariants({ size: 'sm' })}>
                      <T>{'Choisir'}</T>
                    </Link>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(([label, render], i) => (
              <tr key={label} className={i % 2 === 0 ? 'bg-[#fafafa]' : ''}>
                <th scope="row" className="border-t border-[#ececec] p-4 text-start font-semibold text-[#555]">
                  {label}
                </th>
                {items.map((p) => (
                  <td key={p.id} className="border-t border-[#ececec] p-4">
                    {render(p)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
