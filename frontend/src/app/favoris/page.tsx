import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { FavoritesView } from '@/components/shop/favorites-view';

export const metadata: Metadata = { title: 'Mes favoris', robots: { index: false } };

export default function FavoritesPage() {
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: 'Favoris' }]} />
      <FavoritesView />
    </div>
  );
}
