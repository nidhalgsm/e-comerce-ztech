import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { CompareView } from '@/components/shop/compare-view';

export const metadata: Metadata = { title: 'Comparateur', robots: { index: false } };

export default function ComparePage() {
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: 'Comparateur' }]} />
      <div>
        <h1 className="text-[36px] font-bold tracking-tight">Comparer les produits</h1>
        <p className="mt-1.5 text-[#555]">Jusqu’à 3 produits côte à côte.</p>
      </div>
      <CompareView />
    </div>
  );
}
