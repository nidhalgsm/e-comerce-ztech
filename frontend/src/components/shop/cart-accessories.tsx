'use client';

import { useEffect, useState } from 'react';
import type { ProductCard } from '@/lib/types';
import { api } from '@/lib/api';
import { useCart } from '@/store/cart';
import { useHydrated } from '@/lib/use-hydrated';
import { ProductGrid } from '@/components/product/product-card';
import { useT } from '@/lib/i18n/client';
import { SectionTitle } from '@/components/ui/section-title';

/** « Complétez votre achat » : coques, verres trempés et chargeurs compatibles avec le panier. */
export function CartAccessories() {
  const t = useT();
  const hydrated = useHydrated();
  const ids = useCart((s) => [...new Set(s.items.map((i) => i.productId))].sort().join(','));
  const [products, setProducts] = useState<ProductCard[]>([]);

  useEffect(() => {
    if (!hydrated || !ids) return;
    let alive = true;
    api<ProductCard[]>('/cart/accessories', {
      method: 'POST',
      body: JSON.stringify({ product_ids: ids.split(',') }),
    })
      .then((list) => alive && setProducts(list))
      .catch(() => alive && setProducts([]));
    return () => {
      alive = false;
    };
  }, [hydrated, ids]);

  if (!ids || products.length === 0) return null;
  return (
    <section className="flex flex-col gap-6">
      <SectionTitle title={t('Complétez votre achat')} />
      <ProductGrid products={products.slice(0, 4)} />
    </section>
  );
}
