import type { Metadata } from 'next';
import { getFilters, getProducts } from '@/lib/api';
import { Breadcrumb, CatalogView, toApiParams } from '@/components/catalog/catalog-view';

export const metadata: Metadata = {
  title: 'Promos',
  description: 'Smartphones et accessoires à prix réduit chez Z.TECH.',
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PromosPage({ searchParams }: Props) {
  const sp = await searchParams;
  const [data, filters] = await Promise.all([getProducts(toApiParams(sp, { promo: '1' })), getFilters()]);
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: 'Promos' }]} />
      <div className="bg-ink rounded-2xl px-8 py-10 text-white">
        <h1 className="text-[40px] font-bold tracking-tight">Les promos Z.TECH</h1>
        <p className="mt-2 text-[#e4e4e7]">
          Smartphones et accessoires à prix réduit, dans la limite des stocks.
        </p>
      </div>
      <CatalogView data={data} filters={filters} sp={sp} />
    </div>
  );
}
