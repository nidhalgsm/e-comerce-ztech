'use client';

import { Heart } from 'lucide-react';
import { useFavorites } from '@/store/lists';
import { useHydrated } from '@/lib/use-hydrated';
import { cn } from '@/lib/utils';

export function FavoriteButton({ productId, className }: { productId: string; className?: string }) {
  const hydrated = useHydrated();
  const active = useFavorites((s) => s.ids.includes(productId)) && hydrated;
  const toggle = useFavorites((s) => s.toggle);
  return (
    <button
      type="button"
      aria-label={active ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      aria-pressed={active}
      onClick={() => toggle(productId)}
      className={cn(
        'border-line grid size-11 place-items-center rounded-[10px] border',
        active ? 'bg-brand-soft text-brand-dark' : 'text-ink hover:border-ink bg-white',
        className,
      )}
    >
      <Heart className="size-[18px]" fill={active ? 'currentColor' : 'none'} strokeWidth={1.8} />
    </button>
  );
}
