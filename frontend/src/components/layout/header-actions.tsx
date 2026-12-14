'use client';

import Link from 'next/link';
import { Heart, ShoppingCart, User } from 'lucide-react';
import { cartCount, useCart } from '@/store/cart';
import { useFavorites } from '@/store/lists';
import { useHydrated } from '@/lib/use-hydrated';

function Circle({
  href,
  label,
  count,
  children,
}: {
  href: string;
  label: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={count ? `${label}, ${count}` : label}
      className="border-line hover:border-ink relative grid size-11 place-items-center rounded-full border"
    >
      {children}
      {count ? (
        <span className="bg-brand-dark absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold text-white">
          {count}
        </span>
      ) : null}
    </Link>
  );
}

export function HeaderActions() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const favs = useFavorites((s) => s.ids);
  return (
    <nav aria-label="Compte et panier" className="flex items-center gap-2.5">
      <Circle href="/compte" label="Mon compte">
        <User className="size-5" strokeWidth={1.8} />
      </Circle>
      <Circle href="/favoris" label="Favoris" count={hydrated ? favs.length : 0}>
        <Heart className="size-5" strokeWidth={1.8} />
      </Circle>
      <Circle href="/panier" label="Panier" count={hydrated ? cartCount(items) : 0}>
        <ShoppingCart className="size-5" strokeWidth={1.8} />
      </Circle>
    </nav>
  );
}
