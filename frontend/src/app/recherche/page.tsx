import type { Metadata } from 'next';
import { getFilters, getProducts } from '@/lib/api';
import { Breadcrumb, CatalogView, toApiParams } from '@/components/catalog/catalog-view';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = (await searchParams).q;
  return { title: q ? `Recherche « ${q} »` : 'Tous les produits', robots: { index: false } };
}

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim() : '';
  const [data, filters] = await Promise.all([getProducts(toApiParams(sp)), getFilters()]);
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: q ? 'Recherche' : 'Tous les produits' }]} />
      <div>
        <h1 className="text-[34px] font-bold tracking-tight">
          {q ? `Résultats pour « ${q} »` : 'Tous les produits'}
        </h1>
        {q && (
          <p className="mt-1.5 text-[#555]">
            {data.total} produit{data.total > 1 ? 's' : ''} trouvé{data.total > 1 ? 's' : ''}.
          </p>
        )}
      </div>
      <CatalogView data={data} filters={filters} sp={sp} />
    </div>
  );
}
