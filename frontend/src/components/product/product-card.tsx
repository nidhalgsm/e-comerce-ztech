import Image from 'next/image';
import Link from 'next/link';
import { Eye, ShoppingCart } from 'lucide-react';
import type { ProductCard as Card } from '@/lib/types';
import { cn, discountPercent, formatDT } from '@/lib/utils';
import { PhonePlaceholder } from '@/components/ui/phone-placeholder';
import { FavoriteButton } from './favorite-button';
import { T } from '@/lib/i18n/client';

export function StockBadge({
  status,
  inStock,
  className,
}: {
  status: Card['status'];
  inStock: boolean;
  className?: string;
}) {
  const arriving = status === 'arriving';
  const label = arriving ? 'En arrivage' : inStock ? 'En stock' : 'Rupture';
  return (
    <span
      className={cn(
        'flex h-[26px] items-center gap-1.5 rounded-full border bg-white px-2.5 text-xs font-semibold',
        arriving
          ? 'text-brand-darker border-[#fdba8c]'
          : inStock
            ? 'text-success border-[#a7f3c0]'
            : 'border-line text-muted',
        className,
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          arriving ? 'bg-[#ea580c]' : inStock ? 'bg-[#16a34a]' : 'bg-muted',
        )}
      />
      <T>{label}</T>
    </span>
  );
}

/** Carte produit centrée (mockup) : photo, nom, marque, catégorie, prix, 3 boutons. */
export function ProductCard({ product: p, priority }: { product: Card; priority?: boolean }) {
  const pct = discountPercent(p.price, p.compareAt);
  const href = `/produit/${p.slug}`;
  return (
    <article className="flex flex-col items-center gap-1.5 rounded-[14px] border border-[#ececec] bg-white px-3.5 pt-3.5 pb-[18px] text-center transition-shadow hover:shadow-lg">
      <Link
        href={href}
        aria-label={p.name}
        className="relative mb-2 grid h-[190px] w-full place-items-center"
      >
        {p.image ? (
          <Image
            src={p.image}
            alt={p.name}
            fill
            sizes="(max-width: 640px) 50vw, 280px"
            priority={priority}
            className="object-contain"
          />
        ) : (
          <PhonePlaceholder className="h-[122px]" />
        )}
        <StockBadge status={p.status} inStock={p.inStock} className="absolute top-0 end-0" />
        {pct && (
          <span className="bg-brand-dark absolute top-0 start-0 flex h-[26px] items-center rounded-md px-2 text-xs font-bold text-white">
            -{pct} %
          </span>
        )}
      </Link>
      <Link
        href={href}
        className="hover:text-brand-dark line-clamp-2 min-h-10 text-[15px] leading-snug font-semibold"
      >
        {p.name}
      </Link>
      {p.brand && (
        <span className="text-brand-dark text-[11px] font-bold tracking-wider uppercase">{p.brand}</span>
      )}
      {p.category && (
        <span className="text-muted text-[11px] font-medium tracking-wider uppercase">{p.category}</span>
      )}
      <div className="flex items-baseline gap-2 pt-1 pb-2">
        <span className="font-display text-brand-dark text-[21px] font-bold">{formatDT(p.price)}</span>
        {pct && <span className="text-muted text-[13px] line-through">{formatDT(p.compareAt)}</span>}
      </div>
      <div className="flex gap-2">
        <Link
          href={href}
          aria-label={`Choisir ${p.name}`}
          className="border-line hover:border-ink grid size-11 place-items-center rounded-[10px] border"
        >
          <ShoppingCart className="size-[19px]" strokeWidth={1.8} />
        </Link>
        <Link
          href={href}
          aria-label={`Voir ${p.name}`}
          className="border-line hover:border-ink grid size-11 place-items-center rounded-[10px] border"
        >
          <Eye className="size-[19px]" strokeWidth={1.8} />
        </Link>
        <FavoriteButton productId={p.id} />
      </div>
    </article>
  );
}

export function ProductGrid({ products, className }: { products: Card[]; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4', className)}>
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 4} />
      ))}
    </div>
  );
}
