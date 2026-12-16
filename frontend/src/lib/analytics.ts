/** Google Analytics 4 (actif seulement si NEXT_PUBLIC_GA_ID est défini). */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? '';

type GtagItem = {
  item_id: string;
  item_name: string;
  item_variant?: string;
  price?: number;
  quantity?: number;
};

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function track(event: string, params: Record<string, unknown> = {}) {
  if (!GA_ID || typeof window === 'undefined' || !window.gtag) return;
  window.gtag('event', event, params);
}

/** Événements e-commerce GA4, montants en dinars (TND). */
export const ecommerce = (
  event: 'view_item' | 'add_to_cart' | 'begin_checkout' | 'purchase',
  value: number,
  items: GtagItem[],
  extra: Record<string, unknown> = {},
) => track(event, { currency: 'TND', value, items, ...extra });
