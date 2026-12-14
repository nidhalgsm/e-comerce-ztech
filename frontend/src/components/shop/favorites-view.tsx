'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { api } from '@/lib/api';
import type { ProductCard } from '@/lib/types';
import { useFavorites } from '@/store/lists';
import { useHydrated } from '@/lib/use-hydrated';
import { useAuth } from '@/components/auth/auth-provider';
import { ProductGrid } from '@/components/product/product-card';
import { buttonVariants } from '@/components/ui/button';

export function FavoritesView() {
  const hydrated = useHydrated();
  const ids = useFavorites((s) => s.ids);
  const { session } = useAuth();
  const [products, setProducts] = useState<ProductCard[] | null>(null);
  const key = ids.join(',');

  useEffect(() => {
    if (!hydrated) return;
    if (!key) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProducts([]);
      return;
    }
    api<ProductCard[]>(`/products/by-ids?ids=${key}`)
      .then(setProducts)
      .catch(() => setProducts([]));
  }, [key, hydrated]);

  if (!hydrated || products === null) return <div className="bg-surface h-72 animate-pulse rounded-2xl" />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[36px] font-bold tracking-tight">Mes favoris</h1>
          <p className="mt-1.5 text-[#555]">
            {products.length} produit{products.length > 1 ? 's' : ''} ·{' '}
            {session ? 'enregistrés dans votre compte' : 'gardés sur cet appareil'}
          </p>
        </div>
        {!session && (
          <Link
            href="/connexion?retour=/favoris"
            className="text-brand-dark flex min-h-11 items-center font-semibold"
          >
            Se connecter pour les retrouver partout
          </Link>
        )}
      </div>
      {products.length ? (
        <ProductGrid products={products} />
      ) : (
        <div className="border-line flex flex-col items-center gap-3.5 rounded-[14px] border px-6 py-16 text-center">
          <span className="bg-brand-soft grid size-16 place-items-center rounded-full">
            <Heart className="text-brand-dark size-6" />
          </span>
          <h2 className="text-2xl font-semibold">Aucun favori pour l’instant</h2>
          <p className="text-[#555]">Touchez le cœur sur un produit pour le retrouver ici.</p>
          <Link href="/categorie/smartphones" className={buttonVariants()}>
            Voir les smartphones
          </Link>
        </div>
      )}
    </div>
  );
}
