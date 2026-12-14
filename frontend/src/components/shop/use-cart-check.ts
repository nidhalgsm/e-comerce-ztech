'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useCart } from '@/store/cart';

export interface CheckedLine {
  variant_id: string;
  available: boolean;
  reason?: string;
  price?: number;
  quantity?: number;
  requested?: number;
  stock?: number;
}

/** Revérifie prix et stock du panier auprès de l’API, et corrige le panier si besoin. */
export function useCartCheck() {
  const items = useCart((s) => s.items);
  const [lines, setLines] = useState<Record<string, CheckedLine>>({});
  const [loading, setLoading] = useState(false);
  const [adjusted, setAdjusted] = useState<string[]>([]);
  const key = items.map((i) => `${i.variantId}:${i.quantity}`).join('|');

  useEffect(() => {
    const current = useCart.getState().items;
    if (!current.length) return;
    let cancel = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    api<{ lines: CheckedLine[] }>('/cart/check', {
      method: 'POST',
      body: JSON.stringify({
        items: current.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
      }),
    })
      .then(({ lines }) => {
        if (cancel) return;
        setLines(Object.fromEntries(lines.map((l) => [l.variant_id, l])));
        // Prix à jour dans le panier, et quantités ramenées au stock disponible
        const changed: string[] = [];
        useCart.setState((s) => ({
          items: s.items.map((i) => {
            const l = lines.find((x) => x.variant_id === i.variantId);
            if (!l?.available || l.price === undefined) return i;
            const quantity = l.stock !== undefined && i.quantity > l.stock ? l.stock : i.quantity;
            if (quantity !== i.quantity) changed.push(`${i.name} : il en reste ${l.stock}`);
            return l.price !== i.price || quantity !== i.quantity ? { ...i, price: l.price, quantity } : i;
          }),
        }));
        if (changed.length) setAdjusted(changed);
      })
      .catch(() => {})
      .finally(() => !cancel && setLoading(false));
    return () => {
      cancel = true;
    };
  }, [key]);

  return { lines, loading, adjusted };
}
