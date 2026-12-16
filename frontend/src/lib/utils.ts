import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/** 1299.5 → « 1 299,500 DT » (même résultat sur le serveur et dans tous les navigateurs) */
export function formatDT(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === '') return '—';
  const [int, dec] = Math.abs(Number(value)).toFixed(3).split('.');
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return `${Number(value) < 0 ? '−' : ''}${grouped},${dec} DT`;
}

/** Pourcentage de remise entre ancien et nouveau prix. */
export const discountPercent = (price: number | null, compareAt: number | null) =>
  price && compareAt && compareAt > price ? Math.round((1 - price / compareAt) * 100) : null;

/** Lien WhatsApp avec message pré-rempli. */
export function whatsappLink(number: string | undefined, text: string) {
  const digits = (number ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const full = digits.length === 8 ? `216${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export const variantLabel = (v: {
  color_name?: string | null;
  ram_gb?: number | null;
  storage_gb?: number | null;
}) =>
  [v.color_name, v.ram_gb ? `${v.ram_gb} Go` : null, v.storage_gb ? `${v.storage_gb} Go` : null]
    .filter(Boolean)
    .join(' · ');

/** Carte Google Maps sans clé d’API : position = coordonnées ou adresse du magasin. */
export function mapLinks(store: {
  address?: string | null;
  map_query?: string | null;
  map_url?: string | null;
}) {
  const clean = (v?: string | null) => (v && !v.startsWith('[') ? v.trim() : '');
  const q = clean(store.map_query) || clean(store.address);
  if (!q) return null;
  return {
    embed: `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=16&output=embed`,
    directions:
      clean(store.map_url) || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`,
  };
}
