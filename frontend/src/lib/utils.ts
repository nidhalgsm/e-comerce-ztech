import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/** 1299.5 → « 1 299,500 DT » (même résultat sur le serveur et dans tous les navigateurs) */
export function formatDT(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === '') return '—';
  const [int, dec] = Math.abs(Number(value)).toFixed(3).split('.');
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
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
