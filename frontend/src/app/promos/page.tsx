import type { Metadata } from 'next';
import { getFilters, getProducts } from '@/lib/api';
import { Breadcrumb, CatalogView, toApiParams } from '@/components/catalog/catalog-view';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t('Promos'),
    description: t('Smartphones et accessoires à prix réduit chez Z.TECH.'),
  };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PromosPage({ searchParams }: Props) {
  const t = await getT();
  const sp = await searchParams;
  const [data, filters] = await Promise.all([getProducts(toApiParams(sp, { promo: '1' })), getFilters()]);
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: t('Promos') }]} />
      <div className="bg-ink rounded-2xl px-8 py-10 text-white">
        <h1 className="text-[40px] font-bold tracking-tight">
          <T>{'Les promos Z.TECH'}</T>
        </h1>
        <p className="mt-2 text-[#e4e4e7]">
          <T>{'Smartphones et accessoires à prix réduit, dans la limite des stocks.'}</T>
        </p>
      </div>
      <CatalogView data={data} filters={filters} sp={sp} />
    </div>
  );
}
