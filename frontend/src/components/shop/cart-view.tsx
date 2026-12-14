'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCart } from '@/store/cart';
import { useHydrated } from '@/lib/use-hydrated';
import { formatDT } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';
import { PhonePlaceholder } from '@/components/ui/phone-placeholder';
import { useCartCheck } from './use-cart-check';

export function CartView() {
  const hydrated = useHydrated();
  const { items, setQuantity, remove } = useCart();
  const { lines, adjusted } = useCartCheck();

  if (!hydrated) return <div className="bg-surface h-60 animate-pulse rounded-2xl" />;

  if (!items.length) {
    return (
      <div className="border-line flex flex-col items-center gap-3.5 rounded-[14px] border px-6 py-16 text-center">
        <h2 className="text-2xl font-semibold">Votre panier est vide</h2>
        <p className="text-[#555]">Parcourez nos smartphones et accessoires pour trouver votre bonheur.</p>
        <Link href="/categorie/smartphones" className={buttonVariants()}>
          Voir les smartphones
        </Link>
      </div>
    );
  }

  const unavailable = items.filter((i) => lines[i.variantId] && !lines[i.variantId]!.available);
  const subtotal = items
    .filter((i) => !unavailable.includes(i))
    .reduce((s, i) => s + i.price * i.quantity, 0);
  const count = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="flex flex-wrap items-start gap-8">
      <section aria-label="Articles" className="flex min-w-0 flex-[999_1_560px] flex-col">
        {unavailable.length > 0 && (
          <Alert>Certains articles ne sont plus disponibles : retirez-les pour continuer.</Alert>
        )}
        {adjusted.length > 0 && (
          <Alert kind="info">Quantité ajustée au stock disponible — {adjusted.join(' ; ')}.</Alert>
        )}
        {items.map((i) => {
          const l = lines[i.variantId];
          const off = l && !l.available;
          const max = Math.min(l?.stock ?? 20, 20);
          return (
            <article
              key={i.variantId}
              className="flex flex-wrap items-center gap-4 border-b border-[#ececec] py-5 sm:gap-5"
            >
              <Link
                href={`/produit/${i.slug}`}
                className="bg-surface relative grid size-[96px] shrink-0 place-items-center rounded-2xl sm:size-[110px]"
              >
                {i.image ? (
                  <Image src={i.image} alt="" fill sizes="110px" className="object-contain p-2" />
                ) : (
                  <PhonePlaceholder className="h-16" />
                )}
              </Link>
              <div className="flex min-w-[180px] flex-1 flex-col gap-1">
                <Link href={`/produit/${i.slug}`} className="hover:text-brand-dark text-[17px] font-semibold">
                  {i.name}
                </Link>
                {i.variantLabel && <span className="text-muted text-sm">{i.variantLabel}</span>}
                <span className={`text-[13px] font-medium ${off ? 'text-red-700' : 'text-success'}`}>
                  {off ? (l?.reason ?? 'Indisponible') : 'En stock'}
                </span>
              </div>
              <div className="flex h-[46px] items-center rounded-xl border border-[#ddd]">
                <button
                  type="button"
                  aria-label="Diminuer la quantité"
                  disabled={off || i.quantity <= 1}
                  onClick={() => setQuantity(i.variantId, i.quantity - 1)}
                  className="grid h-full w-11 place-items-center disabled:opacity-40"
                >
                  <Minus className="size-4" />
                </button>
                <span className="min-w-6 text-center font-semibold">{i.quantity}</span>
                <button
                  type="button"
                  aria-label="Augmenter la quantité"
                  disabled={off || i.quantity >= max}
                  onClick={() => setQuantity(i.variantId, i.quantity + 1)}
                  className="grid h-full w-11 place-items-center disabled:opacity-40"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <div className="font-display w-32 text-right text-xl font-bold">
                {formatDT(i.price * i.quantity)}
              </div>
              <button
                type="button"
                aria-label={`Retirer ${i.name}`}
                onClick={() => remove(i.variantId)}
                className="bg-surface grid size-11 place-items-center rounded-xl hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="size-[18px]" />
              </button>
            </article>
          );
        })}
        <Link href="/" className="text-brand-dark mt-5 flex min-h-11 items-center self-start font-semibold">
          ← Continuer mes achats
        </Link>
      </section>

      <aside className="border-line flex flex-[1_1_340px] flex-col gap-4 rounded-[14px] border bg-[#fafafa] p-7 lg:sticky lg:top-6">
        <h2 className="text-[22px] font-semibold">Récapitulatif</h2>
        <div className="flex justify-between text-[15px] text-[#555]">
          <span>
            Sous-total ({count} article{count > 1 ? 's' : ''})
          </span>
          <span>{formatDT(subtotal)}</span>
        </div>
        <div className="flex justify-between text-[15px] text-[#555]">
          <span>Livraison</span>
          <span>calculée à l’étape suivante</span>
        </div>
        <div className="bg-line h-px" />
        <div className="font-display flex justify-between text-lg font-bold">
          <span>Total</span>
          <span>{formatDT(subtotal)}</span>
        </div>
        {unavailable.length ? (
          <span className={buttonVariants({ className: 'pointer-events-none opacity-50' })}>
            Passer la commande
          </span>
        ) : (
          <Link href="/commande" className={buttonVariants({ size: 'lg' })}>
            Passer la commande
          </Link>
        )}
        <ul className="flex flex-col gap-2 text-[13px] text-[#555]">
          <li>✓ Sans création de compte</li>
          <li>✓ Paiement à la livraison</li>
          <li>✓ Livraison dans les 24 gouvernorats</li>
        </ul>
      </aside>
    </div>
  );
}
