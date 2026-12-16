'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, GitCompareArrows, Minus, Plus } from 'lucide-react';
import type { ProductDetail, Settings } from '@/lib/types';
import { cn, discountPercent, formatDT, variantLabel, whatsappLink } from '@/lib/utils';
import { useCart } from '@/store/cart';
import { ecommerce } from '@/lib/analytics';
import { useCompare } from '@/store/lists';
import { useHydrated } from '@/lib/use-hydrated';
import { Button, buttonVariants } from '@/components/ui/button';
import { SocialIcon } from '@/components/ui/social-icons';
import { FavoriteButton } from './favorite-button';
import { T, useT } from '@/lib/i18n/client';
import { StockAlert } from './stock-alert';

const uniq = <T,>(arr: T[]) => [...new Set(arr)];

/** Choix de la couleur et du stockage, quantité, panier, WhatsApp. */
export function BuyBox({ product, settings }: { product: ProductDetail; settings: Settings | null }) {
  const t = useT();
  const variants = product.variants;
  const initial =
    variants.find((v) => v.is_default && v.available) ?? variants.find((v) => v.available) ?? variants[0];
  const [color, setColor] = useState(initial?.color_name ?? null);
  const [storage, setStorage] = useState(initial?.storage_gb ?? null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const add = useCart((s) => s.add);
  const hydrated = useHydrated();
  const inCompare = useCompare((s) => s.ids.includes(product.id)) && hydrated;
  const toggleCompare = useCompare((s) => s.toggle);

  const colors = uniq(variants.map((v) => v.color_name).filter(Boolean)) as string[];
  const storages = uniq(variants.map((v) => v.storage_gb).filter(Boolean)) as number[];

  const variant = useMemo(
    () =>
      variants.find(
        (v) =>
          (colors.length ? v.color_name === color : true) &&
          (storages.length ? v.storage_gb === storage : true),
      ) ??
      variants.find((v) => v.color_name === color) ??
      initial,
    [variants, color, storage, colors.length, storages.length, initial],
  );

  if (!variant)
    return (
      <p className="text-muted">
        <T>{'Ce produit n’est pas encore disponible à la vente.'}</T>
      </p>
    );

  const arriving = product.status === 'arriving';
  const canBuy = variant.available && !arriving;
  const maxQty = Math.min(variant.stock, 20);
  const pct = discountPercent(variant.price, variant.compare_at_price);
  const label = variantLabel(variant);
  const store = settings?.store;
  const wa = whatsappLink(
    store?.whatsapp?.startsWith('[') ? '' : store?.whatsapp,
    `Bonjour Z.TECH, je souhaite commander : ${product.name}${label ? ` (${label})` : ''} × ${qty} — ${formatDT(variant.price)}`,
  );

  const addToCart = () => {
    add(
      {
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        variantLabel: label,
        price: variant.price,
        image: product.images[0]?.url ?? null,
      },
      qty,
    );
    setAdded(true);
    ecommerce('add_to_cart', variant.price * qty, [
      {
        item_id: product.id,
        item_name: product.name,
        item_variant: label || undefined,
        price: variant.price,
        quantity: qty,
      },
    ]);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-3.5">
        <span className="font-display text-brand-dark text-[34px] font-bold">{formatDT(variant.price)}</span>
        {pct && (
          <>
            <span className="text-muted text-base line-through">{formatDT(variant.compare_at_price)}</span>
            <span className="bg-brand-dark rounded-md px-2 py-0.5 text-sm font-bold text-white">
              -{pct} %
            </span>
          </>
        )}
      </div>

      {colors.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-[15px] font-semibold">
            <T>{'Couleur :'}</T> <span className="font-normal text-[#555]">{color}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => {
              const hex = variants.find((v) => v.color_name === c)?.color_hex;
              const available = variants.some((v) => v.color_name === c && v.available);
              return (
                <button
                  key={c}
                  type="button"
                  aria-label={`${c}${available ? '' : t(' (indisponible)')}`}
                  aria-pressed={c === color}
                  onClick={() => {
                    setColor(c);
                    setAdded(false);
                  }}
                  className={cn(
                    'relative grid size-12 place-items-center rounded-full border-2 bg-white',
                    c === color ? 'border-brand' : 'border-transparent',
                  )}
                >
                  <span
                    className="size-8 rounded-full border border-[#d4d4d8]"
                    style={{ background: hex ?? '#ddd' }}
                  />
                  {!available && (
                    <span aria-hidden="true" className="bg-muted absolute h-0.5 w-9 rotate-45" />
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {storages.length > 1 && (
        <fieldset>
          <legend className="mb-3 text-[15px] font-semibold">
            <T>{'Stockage'}</T>
          </legend>
          <div className="flex flex-wrap gap-2.5">
            {storages.map((s) => {
              const v = variants.find(
                (x) => x.storage_gb === s && (!colors.length || x.color_name === color),
              );
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === storage}
                  disabled={!v}
                  onClick={() => {
                    setStorage(s);
                    setAdded(false);
                  }}
                  className={cn(
                    'h-12 rounded-xl border px-5 text-sm font-semibold disabled:opacity-40',
                    s === storage
                      ? 'border-ink bg-ink text-white'
                      : 'hover:border-ink border-[#ddd] bg-white',
                  )}
                >
                  {v?.ram_gb ? `${v.ram_gb} Go · ` : ''}
                  {s >= 1024 ? `${s / 1024} To` : `${s} Go`}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <p
        className={cn(
          'text-sm font-semibold',
          arriving ? 'text-brand-darker' : canBuy ? 'text-success' : 'text-muted',
        )}
      >
        {arriving
          ? t('En arrivage — contactez-nous pour réserver')
          : canBuy
            ? variant.stock <= 3
              ? `En stock — plus que ${variant.stock}`
              : t('En stock')
            : t('Rupture de stock pour ce choix')}
      </p>

      <div className="flex flex-wrap gap-3">
        <div className="flex h-14 items-center rounded-[10px] border border-[#ddd]">
          <button
            type="button"
            aria-label={t('Diminuer la quantité')}
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={!canBuy}
            className="grid h-full w-12 place-items-center disabled:opacity-40"
          >
            <Minus className="size-4" />
          </button>
          <span aria-live="polite" className="min-w-7 text-center font-semibold">
            {qty}
          </span>
          <button
            type="button"
            aria-label={t('Augmenter la quantité')}
            onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
            disabled={!canBuy || qty >= maxQty}
            className="grid h-full w-12 place-items-center disabled:opacity-40"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <Button size="lg" className="flex-1 basis-56" onClick={addToCart} disabled={!canBuy}>
          {added ? (
            <>
              <Check className="size-5" /> <T>{'Ajouté au panier'}</T>
            </>
          ) : (
            t('Ajouter au panier')
          )}
        </Button>
        <FavoriteButton productId={product.id} className="size-14" />
      </div>

      {!canBuy && <StockAlert productId={product.id} variantId={variant.id} arriving={arriving} />}

      {added && (
        <div
          role="status"
          className="text-success flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#ecfdf3] px-4 py-3 text-sm"
        >
          <span>
            « {product.name} <T>{'» est dans votre panier.'}</T>
          </span>
          <Link href="/panier" className="font-semibold underline">
            <T>{'Voir le panier'}</T>
          </Link>
        </div>
      )}

      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: 'whatsapp', size: 'lg' })}
        >
          <SocialIcon name="whatsapp" className="size-5" /> <T>{'Commander sur WhatsApp'}</T>
        </a>
      )}

      <button
        type="button"
        onClick={() => toggleCompare(product.id)}
        aria-pressed={inCompare}
        className="hover:text-ink flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-[#555]"
      >
        <GitCompareArrows className="size-[18px]" />
        {inCompare ? t('Ajouté au comparateur') : t('Comparer')}
      </button>
    </div>
  );
}
