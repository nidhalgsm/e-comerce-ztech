import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { CartView } from '@/components/shop/cart-view';
import { CartAccessories } from '@/components/shop/cart-accessories';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Mon panier'), robots: { index: false } };
}

export default async function CartPage() {
  const t = await getT();
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: t('Panier') }]} />
      <h1 className="text-[36px] font-bold tracking-tight">
        <T>{'Mon panier'}</T>
      </h1>
      <CartView />
      <CartAccessories />
    </div>
  );
}
