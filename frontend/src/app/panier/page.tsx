import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { CartView } from '@/components/shop/cart-view';

export const metadata: Metadata = { title: 'Mon panier', robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: 'Panier' }]} />
      <h1 className="text-[36px] font-bold tracking-tight">Mon panier</h1>
      <CartView />
    </div>
  );
}
