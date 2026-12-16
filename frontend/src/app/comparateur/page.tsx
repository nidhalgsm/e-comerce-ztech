import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { CompareView } from '@/components/shop/compare-view';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Comparateur'), robots: { index: false } };
}

export default async function ComparePage() {
  const t = await getT();
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: t('Comparateur') }]} />
      <div>
        <h1 className="text-[36px] font-bold tracking-tight">
          <T>{'Comparer les produits'}</T>
        </h1>
        <p className="mt-1.5 text-[#555]">
          <T>{'Jusqu’à 3 produits côte à côte.'}</T>
        </p>
      </div>
      <CompareView />
    </div>
  );
}
