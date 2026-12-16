import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { FavoritesView } from '@/components/shop/favorites-view';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Mes favoris'), robots: { index: false } };
}

export default async function FavoritesPage() {
  const t = await getT();
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: t('Favoris') }]} />
      <FavoritesView />
    </div>
  );
}
