import type { Metadata } from 'next';
import { getFilters, getProducts } from '@/lib/api';
import { Breadcrumb, CatalogView, toApiParams } from '@/components/catalog/catalog-view';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = (await searchParams).q;
  const t = await getT();
  return {
    title: q ? t('Recherche « {q} »', { q: String(q) }) : t('Tous les produits'),
    robots: { index: false },
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const t = await getT();
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim() : '';
  const [data, filters] = await Promise.all([getProducts(toApiParams(sp)), getFilters()]);
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: q ? t('Recherche') : t('Tous les produits') }]} />
      <div>
        <h1 className="text-[34px] font-bold tracking-tight">
          {q ? `Résultats pour « ${q} »` : t('Tous les produits')}
        </h1>
        {q && (
          <p className="mt-1.5 text-[#555]">
            {data.total} <T>{'produit'}</T>
            {data.total > 1 ? 's' : ''} <T>{'trouvé'}</T>
            {data.total > 1 ? 's' : ''}.
          </p>
        )}
      </div>
      <CatalogView data={data} filters={filters} sp={sp} />
    </div>
  );
}
