import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import type { Filters, ProductList } from '@/lib/types';
import { cn, discountPercent, formatDT } from '@/lib/utils';
import { ProductGrid, StockBadge } from '@/components/product/product-card';
import { FavoriteButton } from '@/components/product/favorite-button';
import { PhonePlaceholder } from '@/components/ui/phone-placeholder';
import { buttonVariants } from '@/components/ui/button';
import { CatalogToolbar } from './catalog-toolbar';
import { FiltersPanel } from './filters-panel';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

type SP = Record<string, string | string[] | undefined>;

/** Paramètres d’adresse → paramètres de l’API /products. */
export function toApiParams(sp: SP, extra: Record<string, string> = {}) {
  const p = new URLSearchParams();
  for (const key of [
    'q',
    'brands',
    'min',
    'max',
    'storage',
    'ram',
    'colors',
    'availability',
    'network',
    'promo',
    'sort',
    'page',
    'perPage',
  ]) {
    const v = sp[key];
    const value = Array.isArray(v) ? v[0] : v;
    if (value) p.set(key, value);
  }
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return p;
}

function pageHref(sp: SP, page: number) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const value = Array.isArray(v) ? v[0] : v;
    if (value && k !== 'page') p.set(k, value);
  }
  if (page > 1) p.set('page', String(page));
  return `?${p.toString()}`;
}

async function Pagination({ page, pages, sp }: { page: number; pages: number; sp: SP }) {
  const t = await getT();
  if (pages < 2) return null;
  const around = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  const cell =
    'grid h-11 min-w-11 place-items-center rounded-xl border border-[#ddd] px-2 text-sm font-semibold';
  return (
    <nav aria-label={t('Pagination')} className="flex flex-wrap justify-center gap-2 pt-4">
      {page > 1 && (
        <Link href={pageHref(sp, page - 1)} aria-label={t('Page précédente')} className={cell}>
          ‹
        </Link>
      )}
      {around.map((n, i) => (
        <span key={n} className="contents">
          {i > 0 && n - around[i - 1]! > 1 && <span className="grid h-11 w-6 place-items-center">…</span>}
          <Link
            href={pageHref(sp, n)}
            aria-current={n === page ? 'page' : undefined}
            className={cn(cell, n === page && 'border-ink bg-ink text-white')}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pages && (
        <Link href={pageHref(sp, page + 1)} aria-label={t('Page suivante')} className={cell}>
          ›
        </Link>
      )}
    </nav>
  );
}

async function ListRow({ p }: { p: ProductList['items'][number] }) {
  const pct = discountPercent(p.price, p.compareAt);
  return (
    <article className="flex flex-wrap items-center gap-5 rounded-[14px] border border-[#ececec] p-3.5">
      <Link
        href={`/produit/${p.slug}`}
        className="bg-surface relative grid size-[120px] shrink-0 place-items-center rounded-xl"
      >
        {p.image ? (
          <Image src={p.image} alt={p.name} fill sizes="120px" className="object-contain p-2" />
        ) : (
          <PhonePlaceholder className="h-20" />
        )}
      </Link>
      <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
        <span className="text-brand-dark text-xs font-bold tracking-wider uppercase">{p.brand}</span>
        <Link href={`/produit/${p.slug}`} className="hover:text-brand-dark text-[17px] font-semibold">
          {p.name}
        </Link>
        <span className="text-muted text-[13px]">{p.category}</span>
        <StockBadge status={p.status} inStock={p.inStock} className="self-start" />
      </div>
      <div className="flex flex-col items-end gap-2.5">
        <div className="text-end">
          {pct && <div className="text-muted text-[13px] line-through">{formatDT(p.compareAt)}</div>}
          <div className="font-display text-brand-dark text-[22px] font-bold">{formatDT(p.price)}</div>
        </div>
        <div className="flex gap-2">
          <Link href={`/produit/${p.slug}`} className={buttonVariants({ size: 'sm' })}>
            <T>{'Choisir'}</T>
          </Link>
          <FavoriteButton productId={p.id} />
        </div>
      </div>
    </article>
  );
}

/** Page catalogue commune : catégorie, recherche, marque, promos. */
export async function CatalogView({
  data,
  filters,
  sp,
  hideBrands,
}: {
  data: ProductList;
  filters: Filters;
  sp: SP;
  hideBrands?: boolean;
}) {
  const t = await getT();
  const view = sp.view === 'liste' ? 'liste' : 'grille';
  const key = JSON.stringify(sp);
  return (
    <div className="flex flex-col gap-4">
      <Suspense>
        <CatalogToolbar total={data.total} filters={filters} hideBrands={hideBrands} />
      </Suspense>
      <div className="flex items-start gap-6">
        <aside
          aria-label={t('Filtres')}
          className="hidden w-[280px] shrink-0 overflow-hidden rounded-[14px] border border-[#ececec] lg:block"
        >
          <p className="font-display px-5 py-4 text-lg font-semibold">
            <T>{'Filtrer par'}</T>
          </p>
          <Suspense>
            <FiltersPanel key={key} filters={filters} hideBrands={hideBrands} />
          </Suspense>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {data.items.length === 0 ? (
            <div className="border-line flex flex-col items-center gap-3 rounded-[14px] border px-6 py-16 text-center">
              <p className="font-display text-xl font-semibold">
                <T>{'Aucun produit ne correspond'}</T>
              </p>
              <p className="text-sm text-[#555]">
                <T>{'Retirez un filtre ou essayez un mot plus général, par exemple « Samsung ».'}</T>
              </p>
              <Link href="?" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                <T>{'Effacer les filtres'}</T>
              </Link>
            </div>
          ) : view === 'liste' ? (
            <div className="flex flex-col gap-3">
              {data.items.map((p) => (
                <ListRow key={p.id} p={p} />
              ))}
            </div>
          ) : (
            <ProductGrid products={data.items} className="lg:grid-cols-3 xl:grid-cols-3" />
          )}
          <Pagination page={data.page} pages={data.pages} sp={sp} />
        </div>
      </div>
    </div>
  );
}

export async function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  const t = await getT();
  return (
    <nav aria-label={t('Fil d’Ariane')} className="text-muted flex flex-wrap gap-2 text-[13px]">
      <Link href="/" className="hover:text-ink">
        <T>{'Accueil'}</T>
      </Link>
      {items.map((it) => (
        <span key={it.label} className="flex gap-2">
          <span aria-hidden="true">›</span>
          {it.href ? (
            <Link href={it.href} className="hover:text-ink">
              {it.label}
            </Link>
          ) : (
            <span className="text-ink">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
